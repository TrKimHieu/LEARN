import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import {
  markNotificationsReadSchema,
  registerPushTokenSchema,
  type MarkNotificationsReadInput,
  type RegisterPushTokenInput,
} from '@learn/contracts';
import { zodBody, zodParam } from '../../../core/exceptions/errors';
import { Auth, CurrentUser, type UserContext } from '../../../core/security';
import { NotificationsService } from '../application/notifications.service';

const limitSchema = z.coerce.number().int().min(1).max(100).default(30);

@Controller('api/v1')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('notifications')
  @Auth()
  list(@CurrentUser() user: UserContext, @Query('limit', zodParam(limitSchema)) limit: number) {
    return this.notifications.list(user.userId, limit);
  }

  @Post('notifications/read')
  @Auth()
  @HttpCode(200)
  markRead(
    @CurrentUser() user: UserContext,
    @Body(zodBody(markNotificationsReadSchema)) body: MarkNotificationsReadInput,
  ) {
    return this.notifications.markRead(user.userId, body);
  }

  @Post('push-tokens')
  @Auth()
  @HttpCode(200)
  register(
    @CurrentUser() user: UserContext,
    @Body(zodBody(registerPushTokenSchema)) body: RegisterPushTokenInput,
  ) {
    return this.notifications.registerPushToken(user.userId, body);
  }

  @Delete('push-tokens/:token')
  @Auth()
  remove(
    @CurrentUser() user: UserContext,
    @Param('token', zodParam(registerPushTokenSchema.shape.token)) token: string,
  ) {
    return this.notifications.removePushToken(user.userId, token);
  }
}
