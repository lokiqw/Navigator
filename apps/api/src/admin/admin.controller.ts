import { Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { AdminService } from './admin.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '@tvia/contracts';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('users')
  users() {
    return this.admin.listUsers();
  }

  @Get('users/:id/profile')
  userProfile(@CurrentUser() user: AuthUser, @Param('id') id: string, @Req() req: Request) {
    return this.admin.getUserProfile(user.id, id, req.ip);
  }

  @Post('users/:id/block')
  block(@CurrentUser() user: AuthUser, @Param('id') id: string, @Req() req: Request) {
    return this.admin.setBlocked(user.id, id, true, req.ip);
  }

  @Post('users/:id/unblock')
  unblock(@CurrentUser() user: AuthUser, @Param('id') id: string, @Req() req: Request) {
    return this.admin.setBlocked(user.id, id, false, req.ip);
  }

  @Get('audit')
  audit() {
    return this.admin.auditLog();
  }

  @Get('stats')
  stats() {
    return this.admin.stats();
  }
}
