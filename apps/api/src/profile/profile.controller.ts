import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ProfileService } from './profile.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ZodPipe } from '../common/zod.pipe';
import {
  AchievementFromOpportunityInput,
  AchievementFromOpportunitySchema,
  AchievementInput,
  AchievementInputSchema,
  AuthUser,
  ExamInput,
  ExamInputSchema,
  ProfileUpdateInput,
  ProfileUpdateSchema,
  ProjectInput,
  ProjectInputSchema,
  SkillInput,
  SkillInputSchema,
  TestAchievementInput,
  TestAchievementSchema,
} from '@tvia/contracts';

@Controller('me/profile')
@UseGuards(JwtAuthGuard)
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.profile.getProfile(user.id);
  }

  @Patch()
  update(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(ProfileUpdateSchema)) input: ProfileUpdateInput,
  ) {
    return this.profile.update(user.id, input);
  }

  @Post('onboarding/complete')
  completeOnboarding(@CurrentUser() user: AuthUser) {
    return this.profile.completeOnboarding(user.id);
  }

  @Post('skills')
  addSkill(@CurrentUser() user: AuthUser, @Body(new ZodPipe(SkillInputSchema)) input: SkillInput) {
    return this.profile.addSkill(user.id, input);
  }

  @Delete('skills/:id')
  removeSkill(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.profile.removeSkill(user.id, id);
  }

  @Post('exams')
  addExam(@CurrentUser() user: AuthUser, @Body(new ZodPipe(ExamInputSchema)) input: ExamInput) {
    return this.profile.addExam(user.id, input);
  }

  @Delete('exams/:id')
  removeExam(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.profile.removeExam(user.id, id);
  }

  @Post('achievements')
  addAchievement(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(AchievementInputSchema)) input: AchievementInput,
  ) {
    return this.profile.addAchievement(user.id, input);
  }

  @Post('achievements/from-opportunity')
  addAchievementFromOpportunity(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(AchievementFromOpportunitySchema)) input: AchievementFromOpportunityInput,
  ) {
    return this.profile.addAchievementFromOpportunity(user.id, input);
  }

  @Post('achievements/test')
  addTestAchievement(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(TestAchievementSchema)) input: TestAchievementInput,
  ) {
    return this.profile.addTestAchievement(user.id, input);
  }

  @Delete('achievements/:id')
  removeAchievement(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.profile.removeAchievement(user.id, id);
  }

  @Post('projects')
  addProject(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(ProjectInputSchema)) input: ProjectInput,
  ) {
    return this.profile.addProject(user.id, input);
  }

  @Delete('projects/:id')
  removeProject(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.profile.removeProject(user.id, id);
  }
}
