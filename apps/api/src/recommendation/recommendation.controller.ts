import { Controller, Get, UseGuards } from '@nestjs/common';
import { RecommendationService } from './recommendation.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '@tvia/contracts';

@Controller('me/recommendations')
@UseGuards(JwtAuthGuard)
export class RecommendationController {
  constructor(private readonly recommendation: RecommendationService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.recommendation.forUser(user.id);
  }
}
