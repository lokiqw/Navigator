import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  AchievementFromOpportunityInput,
  AchievementInput,
  ExamInput,
  ProfileUpdateInput,
  ProjectInput,
  SkillInput,
} from '@tvia/contracts';

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(userId: string) {
    const profile = await this.prisma.profile.findUnique({
      where: { userId },
      include: {
        skills: { orderBy: { name: 'asc' } },
        exams: { orderBy: { year: 'desc' } },
        achievements: {
          orderBy: { year: 'desc' },
          include: { opportunity: { select: { id: true, title: true, type: true } } },
        },
        projects: { orderBy: { title: 'asc' } },
      },
    });
    if (!profile) throw new NotFoundException('Профиль не найден');
    return { ...profile, completeness: this.completeness(profile) };
  }

  async update(userId: string, input: ProfileUpdateInput) {
    const data: Prisma.ProfileUpdateInput = {
      ...input,
      birthDate: input.birthDate ? new Date(input.birthDate) : undefined,
      version: { increment: 1 },
    };
    return this.prisma.profile.update({
      where: { userId },
      data,
      include: {
        skills: true,
        exams: true,
        achievements: true,
        projects: true,
      },
    });
  }

  async addSkill(userId: string, input: SkillInput) {
    const profile = await this.requireProfile(userId);
    const normalizedName = this.normalize(input.name);
    const existing = await this.prisma.userSkill.findFirst({
      where: { profileId: profile.id, normalizedName },
    });
    if (existing) {
      return this.prisma.userSkill.update({
        where: { id: existing.id },
        data: { level: input.level, name: input.name.trim() },
      });
    }
    return this.prisma.userSkill.create({
      data: {
        profileId: profile.id,
        name: input.name.trim(),
        normalizedName,
        level: input.level,
      },
    });
  }

  async removeSkill(userId: string, skillId: string) {
    const profile = await this.requireProfile(userId);
    const skill = await this.prisma.userSkill.findFirst({
      where: { id: skillId, profileId: profile.id },
    });
    if (!skill) throw new NotFoundException('Навык не найден');
    await this.prisma.userSkill.delete({ where: { id: skill.id } });
    return { ok: true };
  }

  async addExam(userId: string, input: ExamInput) {
    const profile = await this.requireProfile(userId);
    return this.prisma.examResult.create({ data: { ...input, profileId: profile.id } });
  }

  async removeExam(userId: string, examId: string) {
    const profile = await this.requireProfile(userId);
    const exam = await this.prisma.examResult.findFirst({
      where: { id: examId, profileId: profile.id },
    });
    if (!exam) throw new NotFoundException('Экзамен не найден');
    await this.prisma.examResult.delete({ where: { id: exam.id } });
    return { ok: true };
  }

  async addAchievement(userId: string, input: AchievementInput) {
    const profile = await this.requireProfile(userId);
    return this.prisma.achievement.create({ data: { ...input, profileId: profile.id } });
  }

  async addAchievementFromOpportunity(userId: string, input: AchievementFromOpportunityInput) {
    const profile = await this.requireProfile(userId);
    const opportunity = await this.prisma.opportunity.findUnique({
      where: { id: input.opportunityId },
      select: { id: true, title: true, type: true, subjectArea: true },
    });
    if (!opportunity) throw new NotFoundException('Возможность не найдена');

    const isAdmission = input.outcome === 'ADMITTED';
    if (isAdmission && opportunity.type !== 'PROGRAM') {
      throw new BadRequestException('Поступление доступно только для образовательных программ');
    }
    if (!isAdmission && !['COURSE', 'INTERNSHIP'].includes(opportunity.type)) {
      throw new BadRequestException('Прохождение доступно для курсов и стажировок');
    }

    const type = isAdmission ? 'Поступление' : 'Прохождение';
    const existing = await this.prisma.achievement.findFirst({
      where: { profileId: profile.id, opportunityId: opportunity.id, type },
    });
    if (existing) return existing;

    return this.prisma.achievement.create({
      data: {
        profileId: profile.id,
        opportunityId: opportunity.id,
        title: `${type}: ${opportunity.title}`,
        type,
        year: new Date().getFullYear(),
        result: isAdmission ? 'Зачислен' : 'Завершено',
        subjectArea: opportunity.subjectArea,
        source: 'PLATFORM_ACTION',
      },
    });
  }

  async removeAchievement(userId: string, achievementId: string) {
    const profile = await this.requireProfile(userId);
    const item = await this.prisma.achievement.findFirst({
      where: { id: achievementId, profileId: profile.id },
    });
    if (!item) throw new NotFoundException('Достижение не найдено');
    await this.prisma.achievement.delete({ where: { id: item.id } });
    return { ok: true };
  }

  async addProject(userId: string, input: ProjectInput) {
    const profile = await this.requireProfile(userId);
    return this.prisma.project.create({
      data: { ...input, url: input.url || null, profileId: profile.id },
    });
  }

  async removeProject(userId: string, projectId: string) {
    const profile = await this.requireProfile(userId);
    const item = await this.prisma.project.findFirst({
      where: { id: projectId, profileId: profile.id },
    });
    if (!item) throw new NotFoundException('Проект не найден');
    await this.prisma.project.delete({ where: { id: item.id } });
    return { ok: true };
  }

  private async requireProfile(userId: string) {
    const profile = await this.prisma.profile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Профиль не найден');
    return profile;
  }

  private normalize(value: string) {
    return value.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');
  }

  private completeness(profile: {
    firstName: string;
    lastName: string;
    birthDate: Date | null;
    region: string;
    educationLevel: string | null;
    institution: string | null;
    specialty: string | null;
    course: string | null;
    interests: string[];
    skills?: unknown[];
    exams?: unknown[];
    achievements?: unknown[];
    projects?: unknown[];
  }) {
    const checks = [
      Boolean(profile.firstName),
      Boolean(profile.lastName),
      Boolean(profile.birthDate),
      Boolean(profile.region),
      Boolean(profile.educationLevel),
      Boolean(profile.institution),
      Boolean(profile.specialty || profile.course),
      profile.interests.length > 0,
      (profile.skills?.length ?? 0) > 0,
      (profile.exams?.length ?? 0) > 0,
      (profile.achievements?.length ?? 0) > 0,
      (profile.projects?.length ?? 0) > 0,
    ];
    const filled = checks.filter(Boolean).length;
    return Math.round((filled / checks.length) * 100);
  }
}
