import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import {
  recordReadingSchema,
  saveBookmarkSchema,
  type RecordReadingInput,
  type SaveBookmarkInput,
} from '@learn/contracts';
import { zodBody, zodParam } from '../../../core/exceptions/errors';
import { Auth, CurrentUser, type UserContext } from '../../../core/security';
import { BookmarksService } from '../application/bookmarks.service';
import { ConceptsService } from '../application/concepts.service';
import { StatsService } from '../application/stats.service';

const idSchema = z.string().uuid();

/** Thuật ngữ, mục đã lưu và thống kê học tập. */
@Controller('api/v1')
export class StudyController {
  constructor(
    private readonly concepts: ConceptsService,
    private readonly bookmarks: BookmarksService,
    private readonly stats: StatsService,
  ) {}

  @Get('courses/:courseId/concepts')
  @Auth()
  listConcepts(
    @CurrentUser() user: UserContext,
    @Param('courseId', zodParam(idSchema)) courseId: string,
  ) {
    return this.concepts.list(user.userId, courseId);
  }

  @Post('courses/:courseId/concepts/deck')
  @HttpCode(200)
  @Auth()
  makeDeck(
    @CurrentUser() user: UserContext,
    @Param('courseId', zodParam(idSchema)) courseId: string,
  ) {
    return this.concepts.makeDeck(user.userId, courseId);
  }

  @Get('progress/stats')
  @Auth()
  studyStats(@CurrentUser() user: UserContext) {
    return this.stats.stats(user.userId);
  }

  @Post('progress/readings')
  @HttpCode(200)
  @Auth()
  recordReading(
    @CurrentUser() user: UserContext,
    @Body(zodBody(recordReadingSchema)) body: RecordReadingInput,
  ) {
    return this.stats.recordReading(user.userId, body);
  }

  @Get('bookmarks')
  @Auth()
  listBookmarks(@CurrentUser() user: UserContext) {
    return this.bookmarks.list(user.userId);
  }

  @Post('bookmarks')
  @HttpCode(200)
  @Auth()
  saveBookmark(
    @CurrentUser() user: UserContext,
    @Body(zodBody(saveBookmarkSchema)) body: SaveBookmarkInput,
  ) {
    return this.bookmarks.save(user.userId, body);
  }

  @Delete('bookmarks/:id')
  @Auth()
  removeBookmark(@CurrentUser() user: UserContext, @Param('id', zodParam(idSchema)) id: string) {
    return this.bookmarks.remove(user.userId, id);
  }
}
