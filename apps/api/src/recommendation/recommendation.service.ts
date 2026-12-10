import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { evaluateOpportunity, GoalSnapshot, OpportunitySnapshot, ProfileSnapshot } from './recommendation.engine';

@Injectable()
export class RecommendationService {
  constructor(private readonly prisma: PrismaService) {}

  async forUser(userId: string) {
    const profile = await this.prisma.profile.findUnique({
      where: { userId },
      include: { skills: true, exams: true },
    });
    if (!profile) throw new NotFoundException('Профиль не найден');
    if (!profile.birthDate) throw new BadRequestException('Укажите дату рождения в профиле');

    const goals = await this.prisma.goal.findMany({
      where: { userId, status: 'ACTIVE' },
      orderBy: [{ isPrimary: 'desc' }, { priority: 'asc' }],
    });

    const opportunities = await this.prisma.opportunity.findMany({
      where: { status: 'PUBLISHED' },
      include: { requirements: true, organization: true },
    });

    const profileSnapshot: ProfileSnapshot = {
      birthDate: profile.birthDate,
      educationLevel: profile.educationLevel,
      interests: profile.interests,
      skills: profile.skills.map((s) => ({
        name: s.name,
        normalizedName: s.normalizedName,
        level: s.level,
      })),
      exams: profile.exams.map((e) => ({
        subject: e.subject,
        score: e.score,
        maxScore: e.maxScore,
      })),
    };

    const goalSnapshots: GoalSnapshot[] = goals.map((g) => ({
      id: g.id,
      title: g.title,
      type: g.type,
      targetOpportunityId: g.targetOpportunityId,
      isPrimary: g.isPrimary,
    }));

    const opportunitySnapshots: OpportunitySnapshot[] = opportunities.map((o) => ({
      id: o.id,
      title: o.title,
      type: o.type,
      category: o.category,
      subjectArea: o.subjectArea,
      format: o.format,
      cost: o.cost,
      region: o.region,
      ageMin: o.ageMin,
      ageMax: o.ageMax,
      educationLevel: o.educationLevel,
      registrationDeadline: o.registrationDeadline,
      organization: o.organization ? { name: o.organization.name } : null,
      requirements: o.requirements.map((r) => ({
        id: r.id,
        importance: r.importance,
        type: r.type,
        value: r.value,
        skillName: r.skillName,
        minLevel: r.minLevel,
      })),
    }));

    const priority: Record<string, number> = {
      ELIGIBLE: 0,
      CONDITIONAL: 1,
      INSUFFICIENT_DATA: 2,
      INELIGIBLE: 3,
    };

    const results = opportunitySnapshots
      .map((opportunity) => evaluateOpportunity(profileSnapshot, goalSnapshots, opportunity))
      .filter((result) => result.status !== 'INELIGIBLE')
      .sort((a, b) => {
        const byStatus = priority[a.status] - priority[b.status];
        if (byStatus !== 0) return byStatus;
        if (b.score !== a.score) return b.score - a.score;
        return (a.deadlineDays ?? 999) - (b.deadlineDays ?? 999);
      })
      .slice(0, 20);

    return {
      items: results,
      generatedAt: new Date().toISOString(),
      profileCompleteness: this.completeness(profile),
    };
  }

  private completeness(profile: {
    firstName: string;
    lastName: string;
    region: string;
    educationLevel: string | null;
    institution: string | null;
    interests: string[];
    skills: unknown[];
    exams: unknown[];
  }) {
    const checks = [
      Boolean(profile.firstName),
      Boolean(profile.lastName),
      Boolean(profile.region),
      Boolean(profile.educationLevel),
      Boolean(profile.institution),
      profile.interests.length > 0,
      profile.skills.length > 0,
      profile.exams.length > 0,
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }
}
