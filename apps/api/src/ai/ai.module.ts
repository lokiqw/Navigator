import { Module } from '@nestjs/common';
import { RecommendationModule } from '../recommendation/recommendation.module';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';

@Module({
  imports: [RecommendationModule],
  controllers: [AiController],
  providers: [AiService],
})
export class AiModule {}
