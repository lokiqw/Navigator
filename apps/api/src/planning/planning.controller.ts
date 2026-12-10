import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { PlanningService } from './planning.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ZodPipe } from '../common/zod.pipe';
import { AuthUser, GoalInput, GoalInputSchema, TaskUpdateInput, TaskUpdateSchema } from '@tvia/contracts';

@Controller('me')
@UseGuards(JwtAuthGuard)
export class PlanningController {
  constructor(private readonly planning: PlanningService) {}

  @Get('goals')
  listGoals(@CurrentUser() user: AuthUser) {
    return this.planning.listGoals(user.id);
  }

  @Post('goals')
  createGoal(@CurrentUser() user: AuthUser, @Body(new ZodPipe(GoalInputSchema)) input: GoalInput) {
    return this.planning.createGoal(user.id, input);
  }

  @Patch('goals/:id')
  updateGoal(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodPipe(GoalInputSchema.partial())) input: Partial<GoalInput>,
  ) {
    return this.planning.updateGoal(user.id, id, input);
  }

  @Delete('goals/:id')
  deleteGoal(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.planning.deleteGoal(user.id, id);
  }

  @Post('goals/:id/roadmap')
  generateRoadmap(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.planning.generateRoadmap(user.id, id);
  }

  @Get('roadmaps/:id')
  getRoadmap(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.planning.getRoadmap(user.id, id);
  }

  @Patch('roadmaps/:id/tasks/:taskId')
  updateTask(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('taskId') taskId: string,
    @Body(new ZodPipe(TaskUpdateSchema)) input: TaskUpdateInput,
  ) {
    return this.planning.updateTask(user.id, id, taskId, input);
  }

  @Delete('roadmaps/:id/tasks/:taskId')
  deleteTask(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('taskId') taskId: string,
  ) {
    return this.planning.deleteTask(user.id, id, taskId);
  }

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthUser) {
    return this.planning.dashboard(user.id);
  }
}
