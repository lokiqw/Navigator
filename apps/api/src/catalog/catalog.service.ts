import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OpportunityInput } from '@tvia/contracts';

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
  }) {
    const where: Prisma.OpportunityWhereInput = { status: 'PUBLISHED' };
    if (query.q) {
      where.OR = [
        { title: { contains: query.q, mode: 'insensitive' } },
        { description: { contains: query.q, mode: 'insensitive' } },
        { category: { contains: query.q, mode: 'insensitive' } },
      ];
    }
    if (query.type) where.type = query.type as never;
    if (query.group === 'internship') {
      where.type = 'INTERNSHIP';
    } else if (query.group === 'event') {
      where.type = 'EVENT';
    } else if (query.group === 'job') {
      where.type = 'JOB';
    } else if (query.group === 'education') {
      where.type = { in: ['OLYMPIAD', 'CONTEST', 'HACKATHON', 'COURSE', 'PROGRAM'] };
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

    const orderBy: Prisma.OpportunityOrderByWithRelationInput =
      query.sort === 'deadline'
        ? { registrationDeadline: 'asc' }
        : query.sort === 'new'
          ? { createdAt: 'desc' }
          : { title: 'asc' };

    const items = await this.prisma.opportunity.findMany({
      where,
      orderBy,
      include: { organization: true, _count: { select: { requirements: true } } },
      take: 60,
    });
    return { items, total: items.length };
  }

  async get(id: string) {
    const item = await this.prisma.opportunity.findUnique({
      where: { id },
      include: { organization: true, requirements: true },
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
