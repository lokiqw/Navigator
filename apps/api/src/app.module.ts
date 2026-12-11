import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { ProfileModule } from './profile/profile.module';
import { CatalogModule } from './catalog/catalog.module';
import { RecommendationModule } from './recommendation/recommendation.module';
import { PlanningModule } from './planning/planning.module';
import { CalendarModule } from './calendar/calendar.module';
import { AdminModule } from './admin/admin.module';
import { IngestionModule } from './ingestion/ingestion.module';
import { AiModule } from './ai/ai.module';

@Controller('health')
export class HealthController {
  @Get()
  health() {
    return { status: 'ok', service: 't-via-api' };
  }

  @Get('live')
  live() {
    return { status: 'ok' };
  }

  @Get('ready')
  ready() {
    return { status: 'ok' };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuditModule,
    AuthModule,
    ProfileModule,
    CatalogModule,
    RecommendationModule,
    PlanningModule,
    CalendarModule,
    AdminModule,
    IngestionModule,
    AiModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
