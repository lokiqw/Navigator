import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { AuthUser } from '@tvia/contracts';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { AiService } from './ai.service';

@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Post('recommendation')
  recommendationHint(
    @CurrentUser() user: AuthUser,
    @Body() body: { refresh?: boolean } | undefined,
  ) {
    return this.ai.recommendationHint(user.id, Boolean(body?.refresh));
  }
}
