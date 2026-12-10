import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import {
  addCourseMembersSchema,
  shareTokenParamSchema,
  type AddCourseMembersInput,
} from '@learn/contracts';
import { zodBody, zodParam } from '../../../core/exceptions/errors';
import { Auth, CurrentUser, type UserContext } from '../../../core/security';
import { SharingService } from '../application/sharing.service';

const idSchema = z.string().uuid();

@Controller('api/v1')
export class SharingController {
  constructor(private readonly sharing: SharingService) {}

  @Get('courses/:id/members')
  @Auth()
  members(@CurrentUser() user: UserContext, @Param('id', zodParam(idSchema)) id: string) {
    return this.sharing.members(user.userId, id);
  }

  @Post('courses/:id/members')
  @HttpCode(200)
  @Auth()
  addMembers(
    @CurrentUser() user: UserContext,
    @Param('id', zodParam(idSchema)) id: string,
    @Body(zodBody(addCourseMembersSchema)) body: AddCourseMembersInput,
  ) {
    return this.sharing.addMembers(user.userId, id, body.userIds);
  }

  @Delete('courses/:id/members/:userId')
  @Auth()
  removeMember(
    @CurrentUser() user: UserContext,
    @Param('id', zodParam(idSchema)) id: string,
    @Param('userId', zodParam(idSchema)) memberId: string,
  ) {
    return this.sharing.removeMember(user.userId, id, memberId);
  }

  @Delete('courses/:id/membership')
  @Auth()
  leave(@CurrentUser() user: UserContext, @Param('id', zodParam(idSchema)) id: string) {
    return this.sharing.leave(user.userId, id);
  }

  @Get('courses/:id/share-link')
  @Auth()
  getLink(@CurrentUser() user: UserContext, @Param('id', zodParam(idSchema)) id: string) {
    return this.sharing.getLink(user.userId, id);
  }

  @Post('courses/:id/share-link')
  @HttpCode(200)
  @Auth()
  createLink(@CurrentUser() user: UserContext, @Param('id', zodParam(idSchema)) id: string) {
    return this.sharing.createLink(user.userId, id);
  }

  @Delete('courses/:id/share-link')
  @Auth()
  revokeLink(@CurrentUser() user: UserContext, @Param('id', zodParam(idSchema)) id: string) {
    return this.sharing.revokeLink(user.userId, id);
  }

  @Post('courses/:id/hide')
  @HttpCode(200)
  @Auth()
  hide(@CurrentUser() user: UserContext, @Param('id', zodParam(idSchema)) id: string) {
    return this.sharing.hide(user.userId, id);
  }

  @Post('courses/:id/unhide')
  @HttpCode(200)
  @Auth()
  unhide(@CurrentUser() user: UserContext, @Param('id', zodParam(idSchema)) id: string) {
    return this.sharing.unhide(user.userId, id);
  }

  @Get('share/:token')
  @Auth()
  preview(
    @CurrentUser() user: UserContext,
    @Param('token', zodParam(shareTokenParamSchema)) token: string,
  ) {
    return this.sharing.preview(user.userId, token);
  }

  @Post('share/:token/join')
  @HttpCode(200)
  @Auth()
  join(
    @CurrentUser() user: UserContext,
    @Param('token', zodParam(shareTokenParamSchema)) token: string,
  ) {
    return this.sharing.join(user.userId, token);
  }
}
