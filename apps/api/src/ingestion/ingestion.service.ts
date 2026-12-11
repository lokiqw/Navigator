import { BadRequestException, Injectable, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { OpportunityType, SourceType } from '@prisma/client';
import { readFile } from 'fs/promises';
import path from 'path';
import { parse } from 'csv-parse/sync';
import { XMLParser } from 'fast-xml-parser';
import { PrismaService } from '../prisma/prisma.service';
import { resolveCity } from '../catalog/geo';
import { AuditService } from '../audit/audit.module';
import { SourceInput } from '@tvia/contracts';

const TYPES = new Set(['OLYMPIAD', 'CONTEST', 'HACKATHON', 'COURSE', 'PROGRAM', 'INTERNSHIP']);
const ORG_TYPES = new Set(['UNIVERSITY', 'COLLEGE', 'COMPANY', 'GOVERNMENT', 'PLATFORM']);

@Injectable()
export class IngestionService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => {
      void this.runScheduled();
    }, 60 * 60 * 1000);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  listSources() {
    return this.prisma.source.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { stagedItems: true, importRuns: true } } },
    });
  }

  createSource(input: SourceInput) {
    return this.prisma.source.create({
      data: {
        name: input.name,
        type: input.type as SourceType,
        url: input.url,
        schedule: input.schedule,
        isActive: input.isActive,
      },
    });
  }

  async run(actorId: string | null, sourceId: string, ip?: string) {
    const source = await this.prisma.source.findUnique({ where: { id: sourceId } });
    if (!source) throw new NotFoundException('Источник не найден');

    const run = await this.prisma.importRun.create({ data: { sourceId, status: 'RUNNING' } });
    try {
      const content = await this.fetchContent(source.url);
      const items = this.parseContent(source.type, content);
      let created = 0;
      for (const raw of items) {
        const payload = this.mapItem(raw, source.name);
        if (!payload.title) continue;
        await this.prisma.stagedOpportunity.create({
          data: {
            sourceId,
            importRunId: run.id,
            externalId: payload.externalId ? String(payload.externalId) : null,
            payload: payload as never,
          },
        });
        created += 1;
      }
      const finished = await this.prisma.importRun.update({
        where: { id: run.id },
        data: {
          status: 'COMPLETED',
          finishedAt: new Date(),
          itemsFound: items.length,
          itemsImported: created,
        },
      });
      await this.prisma.source.update({
        where: { id: sourceId },
        data: { lastRunAt: new Date(), lastStatus: 'COMPLETED' },
      });
      await this.audit.record(actorId, 'ADMIN_RUN_IMPORT', 'Source', sourceId, { items: created }, ip);
      return finished;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Неизвестная ошибка';
      await this.prisma.importRun.update({
        where: { id: run.id },
        data: { status: 'FAILED', finishedAt: new Date(), error: message },
      });
      await this.prisma.source.update({
        where: { id: sourceId },
        data: { lastRunAt: new Date(), lastStatus: 'FAILED' },
      });
      throw new BadRequestException(`Импорт не выполнен: ${message}`);
    }
  }

  listRuns() {
    return this.prisma.importRun.findMany({
      orderBy: { startedAt: 'desc' },
      take: 50,
      include: { source: { select: { id: true, name: true, type: true } } },
    });
  }

  private async runScheduled() {
    const sources = await this.prisma.source.findMany({
      where: { isActive: true, schedule: { in: ['hourly', 'daily'] } },
    });
    for (const source of sources) {
      const interval = source.schedule === 'hourly' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
      const due = !source.lastRunAt || Date.now() - source.lastRunAt.getTime() >= interval;
      if (!due) continue;
      try {
        await this.run(null, source.id);
      } catch {
        // ошибка фиксируется в ImportRun и lastStatus; планировщик продолжает работу
      }
    }
  }

  listStaged(status = 'PENDING') {
    return this.prisma.stagedOpportunity.findMany({
      where: { status: status as never },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { source: { select: { id: true, name: true, type: true } } },
    });
  }

  async approve(actorId: string, stagedId: string, ip?: string) {
    const staged = await this.prisma.stagedOpportunity.findUnique({
      where: { id: stagedId },
      include: { source: true },
    });
    if (!staged) throw new NotFoundException('Запись не найдена');
    if (staged.status !== 'PENDING') throw new BadRequestException('Запись уже обработана');

    const payload = staged.payload as Record<string, unknown>;
    const title = String(payload.title ?? '').trim();
    if (!title) throw new BadRequestException('В записи нет названия');
    const externalId = payload.externalId ? String(payload.externalId) : null;

    const existing = await this.prisma.opportunity.findFirst({
      where: {
        OR: [
          ...(externalId ? [{ externalId }] : []),
          { title },
        ],
      },
    });
    if (existing) {
      await this.prisma.stagedOpportunity.update({
        where: { id: stagedId },
        data: { status: 'APPROVED' },
      });
      return { ok: true, opportunityId: existing.id, duplicate: true };
    }

    const organizationName = String(payload.organizationName ?? 'Импортированный организатор');
    const rawOrgType = String(payload.organizationType ?? '').toUpperCase();
    const organizationType = ORG_TYPES.has(rawOrgType) ? rawOrgType : 'PLATFORM';
    const city = payload.city ? String(payload.city) : null;
    const region = payload.region ? String(payload.region) : (resolveCity(city)?.region ?? null);
    let organization = await this.prisma.organization.findFirst({ where: { name: organizationName } });
    if (!organization) {
      organization = await this.prisma.organization.create({
        data: { name: organizationName, type: organizationType, city },
      });
    }

    const type = TYPES.has(String(payload.type)) ? (String(payload.type) as OpportunityType) : 'CONTEST';
    const deadline = payload.registrationDeadline ? new Date(String(payload.registrationDeadline)) : null;

    const opportunity = await this.prisma.opportunity.create({
      data: {
        title,
        description: String(payload.description ?? 'Описание не указано'),
        type,
        status: 'PUBLISHED',
        organizationId: organization.id,
        category: String(payload.category ?? 'Другое'),
        subjectArea: payload.subjectArea ? String(payload.subjectArea) : null,
        format: String(payload.format ?? 'ONLINE'),
        cost: Number(payload.cost ?? 0) || 0,
        region,
        ageMin: payload.ageMin ? Number(payload.ageMin) : null,
        ageMax: payload.ageMax ? Number(payload.ageMax) : null,
        educationLevel: payload.educationLevel ? String(payload.educationLevel) : null,
        registrationDeadline: deadline && !Number.isNaN(deadline.getTime()) ? deadline : null,
        sourceUrl: payload.sourceUrl
          ? String(payload.sourceUrl)
          : staged.source.url.startsWith('http')
            ? staged.source.url
            : null,
        externalId,
        lastVerifiedAt: new Date(),
        validUntil: deadline && !Number.isNaN(deadline.getTime()) ? deadline : null,
      },
    });

    await this.prisma.stagedOpportunity.update({
      where: { id: stagedId },
      data: { status: 'APPROVED' },
    });
    await this.bumpCatalog();
    await this.audit.record(actorId, 'ADMIN_APPROVE_IMPORT', 'StagedOpportunity', stagedId, { opportunityId: opportunity.id }, ip);
    return { ok: true, opportunityId: opportunity.id, duplicate: false };
  }

  async reject(actorId: string, stagedId: string, ip?: string) {
    const staged = await this.prisma.stagedOpportunity.findUnique({ where: { id: stagedId } });
    if (!staged) throw new NotFoundException('Запись не найдена');
    await this.prisma.stagedOpportunity.update({
      where: { id: stagedId },
      data: { status: 'REJECTED' },
    });
    await this.audit.record(actorId, 'ADMIN_REJECT_IMPORT', 'StagedOpportunity', stagedId, undefined, ip);
    return { ok: true };
  }

  private async fetchContent(url: string) {
    if (url.startsWith('sample://')) {
      const name = url.replace('sample://', '');
      const file = name.endsWith('.csv') ? name : `${name}.csv`;
      return readFile(path.join(__dirname, '..', '..', 'samples', file), 'utf8');
    }
    if (url.startsWith('http://') || url.startsWith('https://')) {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.text();
    }
    return readFile(url, 'utf8');
  }

  private parseContent(type: SourceType, content: string): Record<string, unknown>[] {
    if (type === 'CSV') {
      return parse(content, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        relax_quotes: true,
      }) as Record<string, unknown>[];
    }
    if (type === 'JSON') {
      const data = JSON.parse(content);
      if (Array.isArray(data)) return data;
      if (Array.isArray(data.items)) return data.items;
      throw new Error('JSON должен содержать массив записей');
    }
    const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });
    const data = parser.parse(content);
    const rssItems = data?.rss?.channel?.item;
    const atomItems = data?.feed?.entry;
    const raw = rssItems ?? atomItems ?? [];
    const items = Array.isArray(raw) ? raw : [raw];
    return items.map((item: Record<string, unknown>) => {
      const link = item.link;
      return {
        title: item.title,
        description: item.description ?? item.summary ?? item.content,
        sourceUrl: typeof link === 'string' ? link : (link as Record<string, unknown>)?.['@_href'],
        externalId: item.guid ?? (typeof link === 'string' ? link : undefined),
      };
    });
  }

  private mapItem(raw: Record<string, unknown>, sourceName: string) {
    const get = (key: string) => {
      const value = raw[key];
      return value === undefined || value === null ? '' : String(value).trim();
    };
    return {
      title: get('title'),
      description: get('description') || 'Описание не указано',
      type: get('type') || 'CONTEST',
      category: get('category') || 'Другое',
      subjectArea: get('subjectArea') || undefined,
      format: get('format') || 'ONLINE',
      cost: get('cost') || '0',
      region: get('region') || undefined,
      ageMin: get('ageMin') || undefined,
      ageMax: get('ageMax') || undefined,
      educationLevel: get('educationLevel') || undefined,
      registrationDeadline: get('registrationDeadline') || undefined,
      organizationName: get('organizationName') || sourceName,
      organizationType: get('organizationType') || undefined,
      city: get('city') || undefined,
      sourceUrl: get('sourceUrl') || undefined,
      externalId: get('externalId') || undefined,
    };
  }

  private async bumpCatalog() {
    await this.prisma.catalogState.upsert({
      where: { id: 'singleton' },
      update: { version: { increment: 1 } },
      create: { id: 'singleton', version: 1 },
    });
  }
}
