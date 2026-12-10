import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.module';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  listUsers() {
    return this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        role: true,
        isBlocked: true,
        createdAt: true,
        organization: { select: { id: true, name: true, type: true } },
        profile: {
          select: {
            firstName: true,
            lastName: true,
            region: true,
            educationLevel: true,
            institution: true,
          },
        },
        _count: { select: { goals: true } },
      },
    });
  }

  async getUserProfile(actorId: string, userId: string, ip?: string) {
    const profile = await this.prisma.profile.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            isBlocked: true,
            createdAt: true,
            organization: { select: { id: true, name: true, type: true } },
          },
        },
        skills: true,
        exams: true,
        achievements: true,
        projects: true,
      },
    });
    if (!profile) throw new NotFoundException('Профиль не найден');
    await this.audit.record(actorId, 'ADMIN_VIEW_PROFILE', 'User', userId, { email: profile.user.email }, ip);
    return profile;
  }

  async setBlocked(actorId: string, userId: string, isBlocked: boolean, ip?: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Пользователь не найден');
    if (user.role === 'ADMIN') throw new NotFoundException('Нельзя заблокировать администратора');
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { isBlocked },
      select: { id: true, email: true, isBlocked: true },
    });
    await this.audit.record(
      actorId,
      isBlocked ? 'ADMIN_BLOCK_USER' : 'ADMIN_UNBLOCK_USER',
      'User',
      userId,
      { email: user.email },
      ip,
    );
    return updated;
  }

  auditLog() {
    return this.audit.list();
  }

  async stats() {
    const [users, students, opportunities, published, goals, tasks] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { role: { in: ['SCHOOLCHILD', 'STUDENT'] } } }),
      this.prisma.opportunity.count(),
      this.prisma.opportunity.count({ where: { status: 'PUBLISHED' } }),
      this.prisma.goal.count({ where: { status: 'ACTIVE' } }),
      this.prisma.roadmapTask.count(),
    ]);
    return { users, students, opportunities, published, goals, tasks };
  }
}
