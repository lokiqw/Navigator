import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { ZodPipe } from '../common/zod.pipe';
import { LoginInput, LoginSchema, RegisterInput, RegisterSchema, AuthUser } from '@tvia/contracts';
import { JwtAuthGuard } from './jwt-auth.guard';
import { CurrentUser } from './current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  register(@Body(new ZodPipe(RegisterSchema)) input: RegisterInput) {
    return this.auth.register(input);
  }

  @Post('login')
  login(@Body(new ZodPipe(LoginSchema)) input: LoginInput) {
    return this.auth.login(input);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }

  @Post('logout')
  logout() {
    return { ok: true };
  }
}
