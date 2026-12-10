import { Injectable, UnauthorizedException, BadRequestException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service';
import { ageFromBirthDate, LoginInput, RegisterInput } from '@tvia/contracts';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(input: RegisterInput) {
    const role = input.role ?? 'STUDENT';
    const isPartner = role === 'PARTNER';

    if (!input.policyAccepted) {
      throw new BadRequestException('Необходимо принять Политику информационной безопасности и Политику пользования');
    }

    if (isPartner && !input.organizationName?.trim()) {
      throw new BadRequestException('Для партнёра укажите название организации');
    }

    if (!isPartner) {
      if (!input.birthDate) {
        throw new BadRequestException('Укажите дату рождения');
      }
      const age = ageFromBirthDate(input.birthDate);
      if (Number.isNaN(age) || age < 14) {
        throw new BadRequestException('Регистрация доступна с 14 лет');
      }
      if (age < 18 && !input.guardianConsent) {
        throw new BadRequestException('Для пользователей 14–17 лет требуется согласие законного представителя');
      }
    }

    const existing = await this.prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (existing) throw new ConflictException('Пользователь с таким email уже существует');

    const passwordHash = await argon2.hash(input.password);

    let organizationId: string | null = null;
    if (isPartner) {
      const organization = await this.prisma.organization.create({
        data: {
          name: input.organizationName!.trim(),
          type: input.organizationType ?? 'COMPANY',
        },
      });
      organizationId = organization.id;
    }

    const user = await this.prisma.user.create({
      data: {
        email: input.email.toLowerCase(),
        passwordHash,
        role: role as never,
        organizationId,
        profile: {
          create: {
            firstName: input.firstName,
            lastName: input.lastName,
            birthDate: input.birthDate ? new Date(input.birthDate) : null,
            region: input.region,
            interests: [],
          },
        },
        consents: {
          create: {
            version: '1.0',
            policyAccepted: true,
            guardianConsent: Boolean(input.guardianConsent),
            guardianName: input.guardianName,
          },
        },
      },
      include: { profile: true, organization: true },
    });

    return this.authResponse(user);
  }

  async login(input: LoginInput) {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email.toLowerCase() },
      include: { profile: true, organization: true },
    });
    if (!user) throw new UnauthorizedException('Неверный email или пароль');
    if (user.isBlocked) throw new UnauthorizedException('Аккаунт заблокирован');
    const valid = await argon2.verify(user.passwordHash, input.password);
    if (!valid) throw new UnauthorizedException('Неверный email или пароль');
    return this.authResponse(user);
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true, organization: true },
    });
    if (!user) throw new UnauthorizedException();
    return this.publicUser(user);
  }

  private authResponse(user: {
    id: string;
    email: string;
    role: 'SCHOOLCHILD' | 'STUDENT' | 'PARTNER' | 'ADMIN';
    organizationId: string | null;
    profile: { firstName: string; lastName: string } | null;
    organization: { name: string } | null;
  }) {
    const accessToken = this.jwt.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
    return {
      accessToken,
      user: this.publicUser(user),
    };
  }

  private publicUser(user: {
    id: string;
    email: string;
    role: 'SCHOOLCHILD' | 'STUDENT' | 'PARTNER' | 'ADMIN';
    organizationId: string | null;
    profile: { firstName: string; lastName: string } | null;
    organization: { name: string } | null;
  }) {
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      firstName: user.profile?.firstName ?? '',
      lastName: user.profile?.lastName ?? '',
      organizationId: user.organizationId,
      organizationName: user.organization?.name ?? null,
    };
  }
}
