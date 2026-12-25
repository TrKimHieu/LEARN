import { Controller, Post, Get, Body, Param, Query, Res, Header, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import {
  generateFlashcardsFromTextSchema,
  generateFlashcardsSchema,
  generateLessonsSchema,
  type GenerateFlashcardsFromTextInput,
  type GenerateFlashcardsInput,
  type GenerateLessonsInput,
} from '@learn/contracts';
import { zodBody, zodParam, ApiError } from '../../../core/exceptions/errors';
import {
  Auth,
  CurrentUser,
  RateLimitGuard,
  Throttle,
  type UserContext,
} from '../../../core/security';
import { AiService } from '../application/ai.service';
import { RedisService } from '../../../infra/services';

const idSchema = z.string().uuid();
const TERMINAL = new Set(['SUCCEEDED', 'FAILED', 'CANCELLED']);

@Controller('api/v1/ai')
export class AiController {
  constructor(
    private readonly ai: AiService,
    private readonly redis: RedisService,
  ) {}

  @Post('courses/:courseId/generate-lessons')
  // Đứng trên @Auth() để chạy sau AuthGuard: giới hạn theo userId.
  @UseGuards(RateLimitGuard)
  @Auth()
  @Throttle(10, 60)
  async generateLessons(
    @CurrentUser() user: UserContext,
    @Param('courseId', zodParam(idSchema)) courseId: string,
    // Phải bọc `zodBody()`: truyền thẳng schema Zod làm pipe thì Nest gọi `schema.transform(body)`
    // — hàm TẠO schema mới của Zod, không phải kiểm tra — nên body thành một object schema và
    // mọi tham số (documentIds, language, difficulty) bị bỏ qua âm thầm.
    @Body(zodBody(generateLessonsSchema)) body: GenerateLessonsInput,
  ) {
    return this.ai.generateLessons(user.userId, courseId, body);
  }

  @Post('units/:unitId/generate')
  // Đứng trên @Auth() để chạy sau AuthGuard: giới hạn theo userId.
  @UseGuards(RateLimitGuard)
  @Auth()
  @Throttle(10, 60)
  async generateUnit(
    @CurrentUser() user: UserContext,
    @Param('unitId', zodParam(idSchema)) unitId: string,
  ) {
    return this.ai.generateUnit(user.userId, unitId);
  }

  @Post('courses/:courseId/generate-flashcards')
  // Đứng trên @Auth() để chạy sau AuthGuard: giới hạn theo userId.
  @UseGuards(RateLimitGuard)
  @Auth()
  @Throttle(10, 60)
  async generateFlashcards(
    @CurrentUser() user: UserContext,
    @Param('courseId', zodParam(idSchema)) courseId: string,
    @Body(zodBody(generateFlashcardsSchema)) body: GenerateFlashcardsInput,
  ) {
    return this.ai.generateFlashcards(user.userId, courseId, body);
  }

  @Post('generate-flashcards')
  // Đứng trên @Auth() để chạy sau AuthGuard: giới hạn theo userId.
  @UseGuards(RateLimitGuard)
  @Auth()
  @Throttle(10, 60)
  async generateFlashcardsFromText(
    @CurrentUser() user: UserContext,
    @Body(zodBody(generateFlashcardsFromTextSchema)) body: GenerateFlashcardsFromTextInput,
  ) {
    return this.ai.generateFlashcardsFromText(user.userId, body);
  }

  @Get('jobs')
  @Auth()
  async jobs(@CurrentUser() user: UserContext, @Query('courseId') courseId?: string) {
    if (courseId && !idSchema.safeParse(courseId).success)
      throw ApiError.badRequest('Tham số không hợp lệ.');
    return this.ai.listJobs(user.userId, courseId);
  }

  @Get('jobs/:id')
  @Auth()
  async job(@CurrentUser() user: UserContext, @Param('id', zodParam(idSchema)) id: string) {
    return this.ai.getJob(user.userId, id);
  }

  @Post('jobs/:id/cancel')
  @Auth()
  async cancel(@CurrentUser() user: UserContext, @Param('id', zodParam(idSchema)) id: string) {
    return this.ai.cancelJob(user.userId, id);
  }

  @Get('jobs/:id/stream')
  @Auth()
  @Header('Content-Type', 'text/event-stream')
  @Header('Cache-Control', 'no-cache')
  async stream(
    @CurrentUser() user: UserContext,
    @Param('id', zodParam(idSchema)) id: string,
    @Res() res: Response,
  ) {
    // Chỉ chủ sở hữu job mới nhận stream.
    await this.ai.getJob(user.userId, id);

    let closed = false;
    let unsubscribe = () => {};
    const heartbeat = setInterval(() => res.write(': hb\n\n'), 15_000);
    const cleanup = () => {
      closed = true;
      clearInterval(heartbeat);
      unsubscribe();
    };
    // `res`, không phải `req`: `req` báo 'close' ngay khi đọc xong yêu cầu, lúc stream còn mở.
    res.on('close', cleanup);
    const send = (payload: string, status?: string) => {
      if (closed) return;
      res.write(`data: ${payload}\n\n`);
      if (status && TERMINAL.has(status)) {
        cleanup();
        res.end();
      }
    };

    try {
      res.flushHeaders?.();
      unsubscribe = await this.redis.subscribe(`job:${id}`, (payload) => {
        try {
          send(payload, (JSON.parse(payload) as { status?: string }).status);
        } catch {
          /* bỏ qua event không parse được */
        }
      });
      // Người xem rời đi trong lúc đang đăng ký kênh.
      if (closed) return unsubscribe();
      // Đọc trạng thái SAU khi đã nghe: job xong trong khoảng giữa thì vẫn báo được.
      const job = await this.ai.getJob(user.userId, id);
      send(
        JSON.stringify({
          jobId: id,
          status: job.status,
          progress: job.progress,
          label: job.progressLabel ?? undefined,
        }),
        job.status,
      );
    } catch {
      // Header đã gửi nên không trả lỗi HTTP được; đóng stream, máy khách quay về hỏi lại.
      cleanup();
      res.end();
    }
  }
}
