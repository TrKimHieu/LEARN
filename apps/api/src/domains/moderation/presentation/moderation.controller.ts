import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import {
  createReportSchema,
  resolveReportSchema,
  type CreateReportInput,
  type ResolveReportInput,
} from '@learn/contracts';
import { zodBody, zodParam } from '../../../core/exceptions/errors';
import {
  Auth,
  CurrentUser,
  RateLimitGuard,
  Throttle,
  type UserContext,
} from '../../../core/security';
import { ModerationService } from '../application/moderation.service';

const idSchema = z.string().uuid();

@Controller('api/v1')
export class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

  @Post('reports')
  // Above @Auth() so RateLimitGuard runs after AuthGuard (limit per userId).
  @UseGuards(RateLimitGuard)
  @Auth()
  @Throttle(20, 60)
  report(
    @CurrentUser() user: UserContext,
    @Body(zodBody(createReportSchema)) body: CreateReportInput,
  ) {
    return this.moderation.report(user.userId, body);
  }

  @Get('blocks')
  @Auth()
  blocked(@CurrentUser() user: UserContext) {
    return this.moderation.blocked(user.userId);
  }

  @Post('blocks/:userId')
  @Auth()
  block(@CurrentUser() user: UserContext, @Param('userId', zodParam(idSchema)) target: string) {
    return this.moderation.block(user.userId, target);
  }

  @Delete('blocks/:userId')
  @Auth()
  unblock(@CurrentUser() user: UserContext, @Param('userId', zodParam(idSchema)) target: string) {
    return this.moderation.unblock(user.userId, target);
  }

  @Get('admin/reports')
  @Auth('ADMIN')
  adminList() {
    return this.moderation.adminList();
  }

  @Post('admin/reports/:id/resolve')
  @Auth('ADMIN')
  resolve(
    @CurrentUser() user: UserContext,
    @Param('id', zodParam(idSchema)) id: string,
    @Body(zodBody(resolveReportSchema)) body: ResolveReportInput,
  ) {
    return this.moderation.resolve(user.userId, id, body);
  }
}
