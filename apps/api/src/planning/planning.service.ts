import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GoalInput, TaskUpdateInput } from '@tvia/contracts';
import { evaluateOpportunity, GoalSnapshot, OpportunitySnapshot, ProfileSnapshot } from '../recommendation/recommendation.engine';

@Injectable()
export class PlanningService {
  constructor(private readonly prisma: PrismaService) {}

  async listGoals(userId: string) {
    const goals = await this.prisma.goal.findMany({
      where: { userId, status: 'ACTIVE' },
      orderBy: [{ isPrimary: 'desc' }, { priority: 'asc' }],
      include: {
        targetOpportunity: { select: { id: true, title: true, type: true } },
        roadmaps: {
          where: { status: 'ACTIVE' },
          include: { tasks: { orderBy: { order: 'asc' } } },
        },
      },
    });
    return goals.map((goal) => {
      const roadmap = goal.roadmaps[0];
      return {
        ...goal,
        progress: roadmap ? this.progress(roadmap.tasks) : 0,
        taskCount: roadmap?.tasks.length ?? 0,
      };
    });
  }

  async createGoal(userId: string, input: GoalInput) {
    const count = await this.prisma.goal.count({ where: { userId, status: 'ACTIVE' } });
    if (count >= 3) throw new BadRequestException('Можно создать не более трёх целей');

    if (input.isPrimary) {
      await this.prisma.goal.updateMany({ where: { userId }, data: { isPrimary: false } });
    }
    const shouldBePrimary = input.isPrimary || count === 0;

    return this.prisma.goal.create({
      data: {
        userId,
        type: input.type as never,
        title: input.title,
        targetOpportunityId: input.targetOpportunityId || null,
        deadline: input.deadline ? new Date(input.deadline) : null,
        priority: input.priority,
        isPrimary: shouldBePrimary,
      },
      include: { targetOpportunity: true },
    });
  }

  async updateGoal(userId: string, goalId: string, input: Partial<GoalInput>) {
    const goal = await this.prisma.goal.findFirst({ where: { id: goalId, userId } });
    if (!goal) throw new NotFoundException('Цель не найдена');

    if (input.isPrimary) {
      await this.prisma.goal.updateMany({ where: { userId }, data: { isPrimary: false } });
    }

    return this.prisma.goal.update({
      where: { id: goalId },
      data: {
        title: input.title,
        type: input.type as never,
        targetOpportunityId: input.targetOpportunityId,
        deadline: input.deadline ? new Date(input.deadline) : undefined,
        priority: input.priority,
        isPrimary: input.isPrimary,
        version: { increment: 1 },
      },
      include: { targetOpportunity: true },
    });
  }

  async deleteGoal(userId: string, goalId: string) {
    const goal = await this.prisma.goal.findFirst({ where: { id: goalId, userId } });
    if (!goal) throw new NotFoundException('Цель не найдена');
    await this.prisma.goal.delete({ where: { id: goalId } });
    return { ok: true };
  }

  async generateRoadmap(userId: string, goalId: string) {
    const goal = await this.prisma.goal.findFirst({
      where: { id: goalId, userId },
      include: { targetOpportunity: { include: { requirements: true } } },
    });
    if (!goal) throw new NotFoundException('Цель не найдена');

    const profile = await this.prisma.profile.findUnique({
      where: { userId },
      include: { skills: true, exams: true },
    });
    if (!profile) throw new NotFoundException('Профиль не найден');
    if (!profile.birthDate) throw new BadRequestException('Укажите дату рождения в профиле');

    const gaps: string[] = [];
    if (goal.targetOpportunity) {
      const profileSnapshot: ProfileSnapshot = {
        birthDate: profile.birthDate,
        educationLevel: profile.educationLevel,
        interests: profile.interests,
        skills: profile.skills.map((s) => ({
          name: s.name,
          normalizedName: s.normalizedName,
          level: s.level,
        })),
        exams: profile.exams.map((e) => ({ subject: e.subject, score: e.score, maxScore: e.maxScore })),
      };
      const goalSnapshot: GoalSnapshot = {
        id: goal.id,
        title: goal.title,
        type: goal.type,
        targetOpportunityId: goal.targetOpportunityId,
        isPrimary: goal.isPrimary,
      };
      const opportunitySnapshot: OpportunitySnapshot = {
        id: goal.targetOpportunity.id,
        title: goal.targetOpportunity.title,
        type: goal.targetOpportunity.type,
        category: goal.targetOpportunity.category,
        subjectArea: goal.targetOpportunity.subjectArea,
        format: goal.targetOpportunity.format,
        cost: goal.targetOpportunity.cost,
        region: goal.targetOpportunity.region,
        ageMin: goal.targetOpportunity.ageMin,
        ageMax: goal.targetOpportunity.ageMax,
        educationLevel: goal.targetOpportunity.educationLevel,
        registrationDeadline: goal.targetOpportunity.registrationDeadline,
        requirements: goal.targetOpportunity.requirements.map((r) => ({
          id: r.id,
          importance: r.importance,
          type: r.type,
          value: r.value,
          skillName: r.skillName,
          minLevel: r.minLevel,
        })),
      };
      const evaluation = evaluateOpportunity(profileSnapshot, [goalSnapshot], opportunitySnapshot);
      gaps.push(...evaluation.gaps);
    }

    await this.prisma.roadmap.updateMany({
      where: { userId, status: 'ACTIVE' },
      data: { status: 'ARCHIVED' },
    });

    const deadline = goal.deadline ? new Date(goal.deadline) : new Date(Date.now() + 90 * 86_400_000);
    const due = (offsetDays: number) => new Date(Math.min(deadline.getTime() - 7 * 86_400_000, Date.now() + offsetDays * 86_400_000));

    const tasks: Array<{ title: string; description?: string; dueDate: Date; status?: 'PLANNED' | 'DONE' }> = [];
    if (goal.targetOpportunity) {
      tasks.push({
        title: 'Изучить требования и сроки',
        description: `Проверить условия «${goal.targetOpportunity.title}» и официальный источник.`,
        dueDate: due(7),
      });
      gaps.slice(0, 4).forEach((gap, index) => {
        tasks.push({
          title: `Закрыть пробел: ${gap}`,
          description: 'Скорректировать профиль или пройти подготовку.',
          dueDate: due(14 + index * 7),
        });
      });
      tasks.push({
        title: goal.type === 'INTERNSHIP' ? 'Подготовить резюме и портфолио' : 'Подготовить документы',
        description: 'Собрать подтверждающие сведения и проверить сроки подачи.',
        dueDate: due(30),
      });
      tasks.push({
        title: goal.type === 'INTERNSHIP' ? 'Отправить отклик' : 'Подать документы',
        description: 'Выполнить действие на официальном сайте организации.',
        dueDate: due(45),
      });
    } else {
      tasks.push(
        { title: 'Определить направление', description: 'Изучить рекомендации и выбрать 2–3 направления.', dueDate: due(7) },
        { title: 'Сравнить программы и требования', description: 'Посмотреть каталог возможностей.', dueDate: due(14) },
        { title: 'Сформулировать цель', description: 'Создать конкретную цель с дедлайном.', dueDate: due(21) },
      );
    }

    const roadmap = await this.prisma.roadmap.create({
      data: {
        userId,
        goalId,
        title: `Траектория: ${goal.title}`,
        status: 'ACTIVE',
        tasks: {
          create: tasks.map((task, index) => ({
            title: task.title,
            description: task.description,
            dueDate: task.dueDate,
            status: task.status ?? 'PLANNED',
            order: index + 1,
            opportunityId: index === 0 ? goal.targetOpportunityId : null,
          })),
        },
      },
      include: { tasks: { orderBy: { order: 'asc' } }, goal: true },
    });

    return roadmap;
  }

  async getRoadmap(userId: string, roadmapId: string) {
    const roadmap = await this.prisma.roadmap.findFirst({
      where: { id: roadmapId, userId },
      include: {
        tasks: { orderBy: { order: 'asc' }, include: { opportunity: { select: { id: true, title: true } } } },
        goal: true,
      },
    });
    if (!roadmap) throw new NotFoundException('Траектория не найдена');
    return { ...roadmap, progress: this.progress(roadmap.tasks) };
  }

  async updateTask(userId: string, roadmapId: string, taskId: string, input: TaskUpdateInput) {
    const roadmap = await this.prisma.roadmap.findFirst({ where: { id: roadmapId, userId } });
    if (!roadmap) throw new NotFoundException('Траектория не найдена');
    const task = await this.prisma.roadmapTask.findFirst({ where: { id: taskId, roadmapId } });
    if (!task) throw new NotFoundException('Задача не найдена');
    return this.prisma.roadmapTask.update({
      where: { id: taskId },
      data: {
        status: input.status as never,
        title: input.title,
        dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
      },
    });
  }

  async deleteTask(userId: string, roadmapId: string, taskId: string) {
    const roadmap = await this.prisma.roadmap.findFirst({ where: { id: roadmapId, userId } });
    if (!roadmap) throw new NotFoundException('Траектория не найдена');
    const task = await this.prisma.roadmapTask.findFirst({ where: { id: taskId, roadmapId } });
    if (!task) throw new NotFoundException('Задача не найдена');
    await this.prisma.roadmapTask.delete({ where: { id: taskId } });
    return { ok: true };
  }

  async dashboard(userId: string) {
    const goals = await this.listGoals(userId);
    const roadmaps = await this.prisma.roadmap.findMany({
      where: { userId, status: 'ACTIVE' },
      include: { tasks: true },
    });
    const tasks = roadmaps.flatMap((r) => r.tasks);
    const upcoming = tasks
      .filter((t) => t.status !== 'DONE' && t.status !== 'SKIPPED' && t.dueDate)
      .sort((a, b) => a.dueDate!.getTime() - b.dueDate!.getTime())
      .slice(0, 8);
    const mainGoal = goals.find((g) => g.isPrimary) ?? goals[0];

    return {
      goals,
      mainGoal,
      progress: this.progress(tasks),
      tasksTotal: tasks.length,
      tasksDone: tasks.filter((t) => t.status === 'DONE').length,
      upcoming,
    };
  }

  private progress(tasks: Array<{ status: string }>) {
    if (tasks.length === 0) return 0;
    const done = tasks.filter((t) => t.status === 'DONE').length;
    return Math.round((done / tasks.length) * 100);
  }
}
