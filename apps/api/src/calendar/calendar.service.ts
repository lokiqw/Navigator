import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CalendarEventInput } from '@tvia/contracts';

@Injectable()
export class CalendarService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string) {
    const now = new Date();
    const horizon = new Date(now.getTime() + 90 * 86_400_000);

    const [opportunities, tasks, custom, reminders] = await Promise.all([
      this.prisma.opportunity.findMany({
        where: {
          status: 'PUBLISHED',
          registrationDeadline: { gte: now, lte: horizon },
        },
        select: { id: true, title: true, registrationDeadline: true },
        orderBy: { registrationDeadline: 'asc' },
        take: 30,
      }),
      this.prisma.roadmapTask.findMany({
        where: {
          roadmap: { userId, status: 'ACTIVE' },
          dueDate: { not: null },
        },
        select: { id: true, title: true, dueDate: true, status: true },
        orderBy: { dueDate: 'asc' },
      }),
      this.prisma.calendarEvent.findMany({
        where: { userId },
        orderBy: { date: 'asc' },
      }),
      this.prisma.reminder.findMany({
        where: { userId, isRead: false },
        orderBy: { remindAt: 'asc' },
      }),
    ]);

    const events = [
      ...opportunities.map((o) => ({
        id: `opp-${o.id}`,
        title: `Дедлайн: ${o.title}`,
        date: o.registrationDeadline!,
        type: 'DEADLINE',
        sourceType: 'OPPORTUNITY',
        sourceId: o.id,
      })),
      ...tasks.map((t) => ({
        id: `task-${t.id}`,
        title: `Задача: ${t.title}`,
        date: t.dueDate!,
        type: 'TASK',
        sourceType: 'ROADMAP_TASK',
        sourceId: t.id,
        status: t.status,
      })),
      ...custom.map((e) => ({
        id: `event-${e.id}`,
        title: e.title,
        date: e.date,
        type: e.type,
        sourceType: 'CUSTOM',
        sourceId: e.id,
      })),
    ].sort((a, b) => a.date.getTime() - b.date.getTime());

    const weekAhead = new Date(now.getTime() + 7 * 86_400_000);
    const autoReminders = events
      .filter((e) => e.date >= now && e.date <= weekAhead)
      .slice(0, 10)
      .map((e) => ({
        id: `auto-${e.id}`,
        title: e.title,
        remindAt: e.date,
        isRead: false,
        automatic: true,
      }));

    return {
      events,
      reminders: [
        ...reminders.map((r) => ({ ...r, automatic: false })),
        ...autoReminders,
      ],
    };
  }

  async addEvent(userId: string, input: CalendarEventInput) {
    return this.prisma.calendarEvent.create({
      data: {
        userId,
        title: input.title,
        date: new Date(input.date),
        type: input.type,
      },
    });
  }

  async removeEvent(userId: string, eventId: string) {
    const event = await this.prisma.calendarEvent.findFirst({ where: { id: eventId, userId } });
    if (!event) throw new NotFoundException('Событие не найдено');
    await this.prisma.calendarEvent.delete({ where: { id: event.id } });
    return { ok: true };
  }

  async readReminder(userId: string, reminderId: string) {
    const reminder = await this.prisma.reminder.findFirst({ where: { id: reminderId, userId } });
    if (!reminder) throw new NotFoundException('Напоминание не найдено');
    await this.prisma.reminder.update({ where: { id: reminder.id }, data: { isRead: true } });
    return { ok: true };
  }
}
