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
  TEST_ACHIEVEMENTS,
  TEST_ACHIEVEMENT_FOR_TEST,
  TestAchievementInput,
  TestAchievementKey,
} from '@tvia/contracts';
import { calculateProfileCompleteness } from './profile-completeness';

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
    const completeness = calculateProfileCompleteness(profile);
    return { ...profile, completeness: completeness.percent, missingFields: completeness.missing };
  }

  async completeOnboarding(userId: string) {
    await this.requireProfile(userId);
    return this.prisma.profile.update({
      where: { userId },
      data: { onboardingCompleted: true, onboardingCompletedAt: new Date() },
      select: { onboardingCompleted: true, onboardingCompletedAt: true },
    });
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

  async addTestAchievement(userId: string, input: TestAchievementInput) {
    const profile = await this.requireProfile(userId);
    const testKey = TEST_ACHIEVEMENT_FOR_TEST[input.testId] as TestAchievementKey;
    const unlocked: TestAchievementKey[] = [];

    const ensure = async (
      key: TestAchievementKey,
      result: string,
      comment?: string,
      subjectArea?: string,
    ) => {
      const definition = TEST_ACHIEVEMENTS[key];
      const existing = await this.prisma.achievement.findFirst({
        where: { profileId: profile.id, type: 'Профтест', title: definition.title },
      });
      if (existing) return existing;

      const created = await this.prisma.achievement.create({
        data: {
          profileId: profile.id,
          title: definition.title,
          type: 'Профтест',
          year: new Date().getFullYear(),
          result,
          subjectArea,
          comment,
          source: 'TEST',
        },
      });
      unlocked.push(key);
      return created;
    };

    const achievement = await ensure(
      testKey,
      `Пройден тест «${input.testTitle}». ${input.result}`,
      input.testId,
      input.subjectArea,
    );

    const completed = await this.prisma.achievement.findMany({
      where: { profileId: profile.id, type: 'Профтест', comment: { not: null } },
      select: { comment: true },
    });
    const completedTests = new Set(completed.map((item) => item.comment).filter(Boolean));

    if (completedTests.size >= 1) {
      await ensure('in_game', 'Первый пройденный профтест');
    }
    if (completedTests.size >= 3) {
      await ensure('skill_boost', 'Пройдено три профтеста');
    }

    const achievements = await this.prisma.achievement.findMany({
      where: { profileId: profile.id, type: 'Профтест' },
      orderBy: [{ year: 'desc' }, { title: 'asc' }],
    });

    return { achievement, achievements, unlocked };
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
}
