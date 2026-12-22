import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { zodParam } from '../../../core/exceptions/errors';
import { Auth, CurrentUser, type UserContext } from '../../../core/security';
import { GameService } from '../application/game.service';

const idSchema = z.string().uuid();

@Controller('api/v1/game')
export class GameController {
  constructor(private readonly game: GameService) {}

  @Get()
  @Auth()
  state(@CurrentUser() user: UserContext) {
    return this.game.state(user.userId);
  }

  @Post('quests/:code/claim')
  @HttpCode(200)
  @Auth()
  claim(@CurrentUser() user: UserContext, @Param('code') code: string) {
    return this.game.claimQuest(user.userId, code);
  }

  @Post('chests/:unitId/open')
  @HttpCode(200)
  @Auth()
  open(@CurrentUser() user: UserContext, @Param('unitId', zodParam(idSchema)) unitId: string) {
    return this.game.openChest(user.userId, unitId);
  }
}
