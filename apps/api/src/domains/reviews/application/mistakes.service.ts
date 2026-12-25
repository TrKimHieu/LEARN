import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Prisma } from '@learn/db';
import type {
  CheckResult,
  ExerciseRead,
  MistakesResponse,
  PracticeMistakeInput,
  PracticeMistakeResult,
} from '@learn/contracts';
import { ApiError } from '../../../core/exceptions/errors';
import { idempotencyKeyReused } from '../../../core/srs/idempotency';
import { nextMistake } from '../../../core/srs/mastery';
import { GameService } from '../../gamification/application/game.service';
import { PrismaService } from '../../../infra/services';
import { readableCourseWhere } from '../../courses/infrastructure/repositories/course.repository';
import {
  gradeAnswer,
  publicCorrectAnswer,
  sourceOf,
} from '../../learning/application/exercises.service';

const LIST_LIMIT = 50;

/** Dấu vân tay body một lượt luyện: cùng key khác body → 409, như submit và review. */
export function practiceFingerprint(questionId: string, input: PracticeMistakeInput): string {
  return createHash('sha256')
    .update(JSON.stringify([questionId, input.answer]))
    .digest('hex');
}

/** Câu thuộc bài chưa xoá của khoá người dùng còn đọc được — mất quyền thì lỗi sai cũng ẩn. */
function readableQuestion(userId: string, courseId?: string): Prisma.QuestionWhereInput {
  return {
    exercise: {
      lesson: {
        deletedAt: null,
        ...(courseId ? { courseId } : {}),
        course: readableCourseWhere(userId),
      },
    },
  };
}

const include = {
  question: {
    include: {
      options: { orderBy: { orderIndex: 'asc' } },
      exercise: {
        select: {
          id: true,
          lesson: {
            select: { id: true, title: true, course: { select: { id: true, title: true } } },
          },
        },
      },
    },
  },
} satisfies Prisma.MistakeItemInclude;

/** Kho lỗi sai (spec §4 3.1). Ghi lỗi sai khi nộp bài/chấm thẻ nằm ở `core/srs/memory-store`. */
@Injectable()
export class MistakesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly game: GameService,
  ) {}

  async list(userId: string, courseId?: string): Promise<MistakesResponse> {
    const rows = await this.prisma.client.mistakeItem.findMany({
      where: { userId, resolvedAt: null, question: readableQuestion(userId, courseId) },
      include,
      orderBy: [{ wrongCount: 'desc' }, { lastWrongAt: 'desc' }],
      take: LIST_LIMIT,
    });
    return {
      items: rows.map((m) => {
        const q = m.question;
        const lesson = q.exercise.lesson;
        return {
          // KHÔNG lộ đáp án — giống đề bài tập trước khi nộp.
          question: {
            id: q.id,
            orderIndex: q.orderIndex,
            type: q.type as ExerciseRead['questions'][number]['type'],
            prompt: q.prompt,
            points: q.points,
            options: q.options.map((o) => ({
              id: o.id,
              orderIndex: o.orderIndex,
              label: o.label,
              content: o.content,
            })),
            payload: (q.payload ?? null) as ExerciseRead['questions'][number]['payload'],
          },
          exerciseId: q.exercise.id,
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          courseId: lesson.course.id,
          courseTitle: lesson.course.title,
          wrongCount: m.wrongCount,
          correctStreak: m.correctStreak,
          lastWrongAt: m.lastWrongAt.toISOString(),
        };
      }),
    };
  }

  /**
   * Luyện một câu trong kho lỗi sai: chấm, cập nhật chuỗi đúng (đủ 2 thì khép). Cùng
   * `Idempotency-Key` với lượt trước thì phát lại phản hồi cũ, không cộng chuỗi lần hai.
   */
  async practice(
    userId: string,
    questionId: string,
    input: PracticeMistakeInput,
    idempotencyKey: string | null,
  ): Promise<PracticeMistakeResult> {
    if (input.answer.questionId !== questionId)
      throw ApiError.badRequest('Câu trả lời không khớp câu hỏi.');
    const m = await this.prisma.client.mistakeItem.findFirst({
      where: { userId, questionId, question: readableQuestion(userId) },
      include,
    });
    if (!m) throw ApiError.notFound('Không có câu này trong kho lỗi sai.');
    // shortcut: chỉ nhớ key cuối. Hàng chờ offline gửi lần lượt nên đủ dùng; cần bảng riêng nếu có hai máy cùng luyện một câu.
    const requestHash = idempotencyKey ? practiceFingerprint(questionId, input) : null;
    if (idempotencyKey && m.lastAnswerKey === idempotencyKey && m.lastResponse) {
      if (m.lastRequestHash !== requestHash) throw idempotencyKeyReused();
      return m.lastResponse as unknown as PracticeMistakeResult;
    }

    const q = m.question;
    const isCorrect = gradeAnswer(q, input.answer).isCorrect;
    const now = new Date();
    const next = nextMistake(m, isCorrect, now) ?? m;
    const chunk = q.sourceChunkId
      ? await this.prisma.client.documentChunk.findUnique({
          where: { id: q.sourceChunkId },
          select: { id: true, pageFrom: true, content: true },
        })
      : null;
    const check: CheckResult = {
      questionId,
      isCorrect,
      correctAnswer: publicCorrectAnswer(q),
      explanation: q.explanation,
      source: sourceOf(chunk, q.sourceQuote),
    };
    const result: PracticeMistakeResult = {
      ...check,
      resolved: next.resolvedAt !== null,
      correctStreak: next.correctStreak,
    };
    // Khoá lạc quan: lượt nộp/chấm thẻ/luyện khác ghi dòng này sau lúc đọc thì không ghi đè.
    const count = await this.prisma.client.$transaction(async (tx) => {
      const { count: updated } = await tx.mistakeItem.updateMany({
        where: { userId, questionId, updatedAt: m.updatedAt },
        data: {
          wrongCount: next.wrongCount,
          correctStreak: next.correctStreak,
          lastWrongAt: next.lastWrongAt,
          resolvedAt: next.resolvedAt,
          lastAnswerKey: idempotencyKey,
          lastRequestHash: requestHash,
          lastResponse: result as unknown as Prisma.InputJsonValue,
        },
      });
      // Luyện đúng một câu sai thì hồi 1 tim (spec §4 4.2).
      if (updated > 0 && isCorrect) await this.game.changeHearts(tx, userId, 1, now);
      return updated;
    });
    if (count === 0) throw ApiError.conflict('Câu này vừa được cập nhật ở nơi khác, hãy thử lại.');
    return result;
  }
}
