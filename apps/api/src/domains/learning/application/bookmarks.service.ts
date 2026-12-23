import { Injectable } from '@nestjs/common';
import { newId, type Prisma } from '@learn/db';
import type { Bookmark, BookmarkList, SaveBookmarkInput } from '@learn/contracts';
import { ApiError } from '../../../core/exceptions/errors';
import { PrismaService } from '../../../infra/services';
import { readableCourseWhere } from '../../courses/infrastructure/repositories/course.repository';

const LIMIT = 200;

const include = {
  lesson: { select: { title: true, course: { select: { id: true, title: true } } } },
  question: { select: { prompt: true } },
} satisfies Prisma.BookmarkInclude;

const toPublic = (b: Prisma.BookmarkGetPayload<{ include: typeof include }>): Bookmark => ({
  id: b.id,
  lessonId: b.lessonId,
  lessonTitle: b.lesson.title,
  courseId: b.lesson.course.id,
  courseTitle: b.lesson.course.title,
  questionId: b.questionId,
  prompt: b.question?.prompt ?? null,
  note: b.note,
  createdAt: b.createdAt.toISOString(),
});

/** Bài học và câu hỏi đã lưu kèm ghi chú (spec §4 5.4). */
@Injectable()
export class BookmarksService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<BookmarkList> {
    const rows = await this.prisma.client.bookmark.findMany({
      // Mất quyền đọc khoá thì mục đã lưu cũng ẩn.
      where: { userId, lesson: { deletedAt: null, course: readableCourseWhere(userId) } },
      include,
      orderBy: { createdAt: 'desc' },
      take: LIMIT,
    });
    return { bookmarks: rows.map(toPublic) };
  }

  async save(userId: string, input: SaveBookmarkInput): Promise<Bookmark> {
    const lesson = await this.prisma.client.lesson.findFirst({
      where: {
        id: input.lessonId,
        deletedAt: null,
        course: readableCourseWhere(userId),
        ...(input.questionId
          ? { exercises: { some: { questions: { some: { id: input.questionId } } } } }
          : {}),
      },
      select: { id: true },
    });
    if (!lesson) throw ApiError.notFound('Không tìm thấy nội dung cần lưu.');
    const refId = input.questionId ?? input.lessonId;
    const note = input.note === undefined ? undefined : input.note || null;
    const row = await this.prisma.client.bookmark.upsert({
      where: { userId_refId: { userId, refId } },
      create: {
        id: newId(),
        userId,
        refId,
        lessonId: input.lessonId,
        questionId: input.questionId ?? null,
        note: note ?? null,
      },
      update: note === undefined ? {} : { note },
      include,
    });
    return toPublic(row);
  }

  async remove(userId: string, id: string): Promise<{ id: string }> {
    await this.prisma.client.bookmark.deleteMany({ where: { id, userId } });
    return { id };
  }
}
