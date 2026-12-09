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
    const age = ageFromBirthDate(input.birthDate);
    if (Number.isNaN(age) || age < 14) {
      throw new BadRequestException('Регистрация доступна с 14 лет');
    }
    if (age < 18 && !input.guardianConsent) {
      throw new BadRequestException('Для пользователей 14–17 лет требуется согласие законного представителя');
    }

    const existing = await this.prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (existing) throw new ConflictException('Пользователь с таким email уже существует');

    const passwordHash = await argon2.hash(input.password);
    const user = await this.prisma.user.create({
      data: {
        email: input.email.toLowerCase(),
        passwordHash,
        role: 'STUDENT',
        profile: {
          create: {
            firstName: input.firstName,
            lastName: input.lastName,
            birthDate: new Date(input.birthDate),
            region: input.region,
            interests: [],
          },
        },
        consents: {
          create: {
            version: '2026-12-09',
            guardianConsent: Boolean(input.guardianConsent),
            guardianName: input.guardianName,
          },
        },
      },
      include: { profile: true },
    });

    return this.authResponse(user);
  }

  async login(input: LoginInput) {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email.toLowerCase() },
      include: { profile: true },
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
      include: { profile: true },
    });
    if (!user) throw new UnauthorizedException();
    return this.publicUser(user);
  }

  private authResponse(user: {
    id: string;
    email: string;
    role: 'STUDENT' | 'ADMIN';
    profile: { firstName: string; lastName: string } | null;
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
    role: 'STUDENT' | 'ADMIN';
    profile: { firstName: string; lastName: string } | null;
  }) {
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      firstName: user.profile?.firstName ?? '',
      lastName: user.profile?.lastName ?? '',
    };
  }
}
