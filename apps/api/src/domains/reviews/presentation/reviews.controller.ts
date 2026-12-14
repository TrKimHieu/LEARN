import { Controller, Get, Post, Body, Headers, Param, Query } from '@nestjs/common';
import { z } from 'zod';
import {
  mistakesQuerySchema,
  practiceMistakeSchema,
  type PracticeMistakeInput,
  dueReviewsQuerySchema,
  submitReviewSchema,
  type DueReviewsQuery,
  type SubmitReviewInput,
} from '@learn/contracts';
import { zodBody, zodParam } from '../../../core/exceptions/errors';
import { Auth, CurrentUser, type UserContext } from '../../../core/security';
import { parseIdempotencyKey } from '../../../core/srs/idempotency';
import { ReviewsService } from '../application/reviews.service';
import { MistakesService } from '../application/mistakes.service';

const idSchema = z.string().uuid();

@Controller('api/v1/reviews')
export class ReviewsController {
  constructor(
    private readonly reviews: ReviewsService,
    private readonly mistakes: MistakesService,
  ) {}

  /** Kho lỗi sai (spec §4 3.1) — câu chưa khép, lọc theo khoá nếu có. */
  @Get('mistakes')
  @Auth()
  listMistakes(
    @CurrentUser() user: UserContext,
    @Query(zodBody(mistakesQuerySchema)) query: { courseId?: string },
  ) {
    return this.mistakes.list(user.userId, query.courseId);
  }

  @Post('mistakes/:questionId')
  @Auth()
  practiceMistake(
    @CurrentUser() user: UserContext,
    @Param('questionId', zodParam(idSchema)) questionId: string,
    @Body(zodBody(practiceMistakeSchema)) body: PracticeMistakeInput,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.mistakes.practice(
      user.userId,
      questionId,
      body,
      parseIdempotencyKey(idempotencyKey),
    );
  }

  // Đăng ký trước `:questionId` — "due" phải khớp route literal này, không bị nuốt bởi tham số động.
  @Get('due')
  @Auth()
  due(
    @CurrentUser() user: UserContext,
    @Query(zodBody(dueReviewsQuerySchema)) query: DueReviewsQuery,
  ) {
    return this.reviews.due(user.userId, query.limit);
  }

  @Get('queue')
  @Auth()
  queue(@CurrentUser() user: UserContext) {
    return this.reviews.queue(user.userId);
  }

  @Post(':questionId')
  @Auth()
  review(
    @CurrentUser() user: UserContext,
    @Param('questionId', zodParam(idSchema)) questionId: string,
    @Body(zodBody(submitReviewSchema)) body: SubmitReviewInput,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.reviews.review(user.userId, questionId, body, parseIdempotencyKey(idempotencyKey));
  }
}
