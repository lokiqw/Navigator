import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { IngestionService } from './ingestion.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ZodPipe } from '../common/zod.pipe';
import { AuthUser, SourceInput, SourceInputSchema } from '@tvia/contracts';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class IngestionController {
  constructor(private readonly ingestion: IngestionService) {}

  @Get('sources')
  sources() {
    return this.ingestion.listSources();
  }

  @Post('sources')
  createSource(@Body(new ZodPipe(SourceInputSchema)) input: SourceInput) {
    return this.ingestion.createSource(input);
  }

  @Post('sources/:id/run')
  run(@CurrentUser() user: AuthUser, @Param('id') id: string, @Req() req: Request) {
    return this.ingestion.run(user.id, id, req.ip);
  }

  @Get('imports')
  imports() {
    return this.ingestion.listRuns();
  }

  @Get('staged')
  staged(@Query('status') status?: string) {
    return this.ingestion.listStaged(status ?? 'PENDING');
  }

  @Post('staged/:id/approve')
  approve(@CurrentUser() user: AuthUser, @Param('id') id: string, @Req() req: Request) {
    return this.ingestion.approve(user.id, id, req.ip);
  }

  @Post('staged/:id/reject')
  reject(@CurrentUser() user: AuthUser, @Param('id') id: string, @Req() req: Request) {
    return this.ingestion.reject(user.id, id, req.ip);
  }
}
