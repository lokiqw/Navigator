import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthUser } from '@tvia/contracts';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser => {
    return context.switchToHttp().getRequest().user;
  },
);
