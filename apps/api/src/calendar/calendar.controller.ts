import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CalendarService } from './calendar.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ZodPipe } from '../common/zod.pipe';
import { AuthUser, CalendarEventInput, CalendarEventInputSchema } from '@tvia/contracts';

@Controller('me/calendar')
@UseGuards(JwtAuthGuard)
export class CalendarController {
  constructor(private readonly calendar: CalendarService) {}

  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.calendar.get(user.id);
  }

  @Post('events')
  addEvent(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(CalendarEventInputSchema)) input: CalendarEventInput,
  ) {
    return this.calendar.addEvent(user.id, input);
  }

  @Delete('events/:id')
  removeEvent(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.calendar.removeEvent(user.id, id);
  }

  @Post('reminders/:id/read')
  readReminder(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.calendar.readReminder(user.id, id);
  }
}
