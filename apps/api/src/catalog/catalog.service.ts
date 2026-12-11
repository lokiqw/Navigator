import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { isOpportunityKind } from './opportunity-kind';
import { citiesInRegion, citiesWithin, cityNamesFor, distanceToCity, resolveCity } from './geo';
import { subjectAreasFor } from './subjects';
import { OpportunityInput, searchTerms } from '@tvia/contracts';

const PUBLIC_CARD_SELECT = {
  id: true,
  title: true,
  description: true,
  type: true,
  status: true,
  category: true,
  subjectArea: true,
  format: true,
  funding: true,
  cost: true,
  region: true,
  ageMin: true,
  ageMax: true,
  educationLevel: true,
  startDate: true,
  endDate: true,
  registrationDeadline: true,
  duration: true,
  results: true,
  passingScore: true,
  passingScoreYear: true,
  passingScoreNote: true,
  sourceUrl: true,
  lastVerifiedAt: true,
  organization: { select: { id: true, name: true, type: true, city: true, website: true } },
  requirements: { where: { type: 'EXAM' }, select: { id: true, value: true } },
  _count: { select: { requirements: true } },
} satisfies Prisma.OpportunitySelect;

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: {
    q?: string;
    type?: string;
    format?: string;
    maxCost?: string;
    educationLevel?: string;
    region?: string;
    sort?: string;
    group?: string;
    funding?: string;
    institution?: string;
    page?: string;
    limit?: string;
    kind?: string;
    open?: string;
    city?: string;
    near?: string;
    radius?: string;
    area?: string;
    subject?: string;
  }) {
    const where: Prisma.OpportunityWhereInput = { status: 'PUBLISHED' };
    const filters: Prisma.OpportunityWhereInput[] = [];
    const nearCenter = resolveCity(query.near);
    const center = nearCenter ?? resolveCity(query.city);
    const radius = Math.min(Math.max(Number(query.radius) || 100, 1), 2000);
    if (query.q) {
      const terms = searchTerms(query.q);
      filters.push({
        OR: terms.flatMap((term) => [
          { title: { contains: term, mode: 'insensitive' as const } },
          { description: { contains: term, mode: 'insensitive' as const } },
          { category: { contains: term, mode: 'insensitive' as const } },
          { subjectArea: { contains: term, mode: 'insensitive' as const } },
        ]),
      });
    }
    if (query.type) where.type = query.type as never;
    if (query.group === 'internship') {
      where.type = 'INTERNSHIP';
    } else if (query.group === 'event') {
      where.type = 'EVENT';
    } else if (query.group === 'job') {
      where.type = 'JOB';
    } else if (query.group === 'course') {
      where.type = 'COURSE';
    } else if (query.group === 'education') {
      where.type = { in: ['OLYMPIAD', 'CONTEST', 'HACKATHON', 'COURSE', 'PROGRAM'] };
    }
    if (query.institution === 'university') {
      where.type = 'PROGRAM';
      where.organization = { type: 'UNIVERSITY' };
    } else if (query.institution === 'college') {
      where.type = 'PROGRAM';
      where.organization = { type: 'COLLEGE' };
    }
    if (query.funding === 'FREE') {
      where.funding = { in: ['FREE', 'BOTH'] };
    } else if (query.funding === 'PAID') {
      where.funding = { in: ['PAID', 'BOTH'] };
    } else if (query.funding === 'BOTH') {
      where.funding = 'BOTH';
    }
    if (query.format) where.format = query.format;
    if (query.maxCost) where.cost = { lte: Number(query.maxCost) };
    if (query.educationLevel) where.educationLevel = { contains: query.educationLevel, mode: 'insensitive' };
    if (query.region) where.region = { contains: query.region, mode: 'insensitive' };
    if (query.kind) {
      const kinds = query.kind
        .split(',')
        .map((value) => value.trim().toUpperCase())
        .filter(isOpportunityKind);

      if (kinds.length > 0) {
        filters.push({
          OR: kinds.map((kind) =>
            kind === 'UNIVERSITY' || kind === 'COLLEGE'
              ? { type: 'PROGRAM' as never, organization: { type: kind as never } }
              : { type: kind as never },
          ),
        });
      }
    }
    if (query.open === 'true') {
      filters.push({
        OR: [{ registrationDeadline: null }, { registrationDeadline: { gte: new Date() } }],
      });
    }

    const subjectAreas = subjectAreasFor(query.subject);
    if (subjectAreas.length > 0) {
      filters.push({ subjectArea: { in: subjectAreas } });
    }

    if (query.area) {
      filters.push({ organization: { city: { in: citiesInRegion(query.area) } } });
    } else if (query.city) {
      filters.push({ organization: { city: { in: cityNamesFor(query.city) } } });
    }

    if (nearCenter) {
      filters.push({ organization: { city: { in: citiesWithin(nearCenter, radius).map((city) => city.name) } } });
    }

    if (filters.length > 0) {
      where.AND = filters;
    }

    const orderBy: Prisma.OpportunityOrderByWithRelationInput =
      query.sort === 'deadline'
        ? { registrationDeadline: 'asc' }
        : query.sort === 'new'
          ? { createdAt: 'desc' }
          : { title: 'asc' };

    const take = Math.min(Math.max(Number(query.limit) || 24, 1), 60);
    const page = Math.max(Number(query.page) || 1, 1);
    const skip = (page - 1) * take;

    if (query.near && !nearCenter) {
      return { items: [], total: 0, page, limit: take, hasMore: false };
    }

    const radiusMode = Boolean(nearCenter);

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.opportunity.findMany({
        where,
        orderBy,
        skip: radiusMode ? 0 : skip,
        take: radiusMode ? Math.min(take * 10, 300) : take,
        select: PUBLIC_CARD_SELECT,
      }),
      this.prisma.opportunity.count({ where }),
    ]);

    const items: Array<(typeof rows)[number] & { distanceKm?: number | null }> = center
      ? rows.map((row) => ({ ...row, distanceKm: distanceToCity(center, row.organization?.city) }))
      : rows;

    if (radiusMode) {
      items.sort(
        (a, b) => (a.distanceKm ?? Number.POSITIVE_INFINITY) - (b.distanceKm ?? Number.POSITIVE_INFINITY),
      );
    }

    const pageItems = radiusMode ? items.slice(skip, skip + take) : items;

    return { items: pageItems, total, page, limit: take, hasMore: skip + pageItems.length < total };
  }

  async get(id: string) {
    const item = await this.prisma.opportunity.findUnique({
      where: { id },
      select: { ...PUBLIC_CARD_SELECT, requirements: true },
    });
    if (!item || item.status !== 'PUBLISHED') throw new NotFoundException('Возможность не найдена');
    return item;
  }

  async organizations() {
    return this.prisma.organization.findMany({ orderBy: { name: 'asc' } });
  }

  async adminList() {
    return this.prisma.opportunity.findMany({
      orderBy: { updatedAt: 'desc' },
      include: { organization: true, _count: { select: { requirements: true } } },
    });
  }

  async partnerList(organizationId: string) {
    return this.prisma.opportunity.findMany({
      where: { organizationId },
      orderBy: { updatedAt: 'desc' },
      include: { organization: true, _count: { select: { requirements: true } } },
    });
  }

  async createForOrganization(organizationId: string, input: OpportunityInput) {
    return this.create({
      ...input,
      organizationId,
      status: 'PUBLISHED',
    });
  }

  async updateForOrganization(organizationId: string, id: string, input: OpportunityInput) {
    const existing = await this.prisma.opportunity.findUnique({ where: { id } });
    if (!existing || existing.organizationId !== organizationId) {
      throw new NotFoundException('Возможность не найдена');
    }
    return this.update(id, { ...input, organizationId });
  }

  async create(input: OpportunityInput) {
    const item = await this.prisma.opportunity.create({
      data: this.toData(input),
      include: { organization: true, requirements: true },
    });
    await this.bumpCatalog();
    return item;
  }

  async update(id: string, input: OpportunityInput) {
    const existing = await this.prisma.opportunity.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Возможность не найдена');

    const item = await this.prisma.$transaction(async (tx) => {
      await tx.opportunityRequirement.deleteMany({ where: { opportunityId: id } });
      return tx.opportunity.update({
        where: { id },
        data: {
          ...this.toData(input),
          requirements: { create: input.requirements.map((r) => this.requirementData(r)) },
        },
        include: { organization: true, requirements: true },
      });
    });
    await this.bumpCatalog();
    return item;
  }

  async publish(id: string) {
    const item = await this.prisma.opportunity.update({
      where: { id },
      data: { status: 'PUBLISHED', lastVerifiedAt: new Date() },
    });
    await this.bumpCatalog();
    return item;
  }

  async archive(id: string) {
    const item = await this.prisma.opportunity.update({
      where: { id },
      data: { status: 'ARCHIVED' },
    });
    await this.bumpCatalog();
    return item;
  }

  private toData(input: OpportunityInput): Prisma.OpportunityCreateInput {
    return {
      title: input.title,
      description: input.description,
      type: input.type as never,
      status: input.status as never,
      funding: input.funding as never,
      category: input.category,
      subjectArea: input.subjectArea,
      format: input.format,
      cost: input.cost,
      region: input.region,
      ageMin: input.ageMin,
      ageMax: input.ageMax,
      educationLevel: input.educationLevel,
      startDate: input.startDate ? new Date(input.startDate) : undefined,
      endDate: input.endDate ? new Date(input.endDate) : undefined,
      registrationDeadline: input.registrationDeadline ? new Date(input.registrationDeadline) : undefined,
      duration: input.duration,
      results: input.results,
      sourceUrl: input.sourceUrl,
      lastVerifiedAt: input.lastVerifiedAt ? new Date(input.lastVerifiedAt) : new Date(),
      validUntil: input.validUntil ? new Date(input.validUntil) : undefined,
      organization: input.organizationId ? { connect: { id: input.organizationId } } : undefined,
      requirements: { create: input.requirements.map((r) => this.requirementData(r)) },
    };
  }

  private requirementData(r: OpportunityInput['requirements'][number]) {
    return {
      importance: r.importance as never,
      type: r.type as never,
      value: r.value,
      skillName: r.skillName,
      minLevel: r.minLevel,
      weight: r.weight ?? 1,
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
