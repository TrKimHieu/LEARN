import { Injectable } from '@nestjs/common';
import { newId } from '@learn/db';
import { PrismaService, type Db } from '../../../../infra/services';
import { env } from '../../../../environment';
import { writableCourseWhere } from '../../../courses/infrastructure/repositories/course.repository';

export type AIJobTypeName =
  | 'EXTRACT_DOCUMENT'
  | 'GENERATE_LESSONS'
  | 'REGENERATE_LESSON'
  | 'GENERATE_FLASHCARDS'
  | 'GENERATE_UNIT';

@Injectable()
export class AIJobRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Job thuộc người dùng — lọc `requestedById` tại truy vấn (chống IDOR). */
  findOwned(id: string, userId: string, db: Db = this.prisma.client) {
    return db.aIJob.findFirst({ where: { id, requestedById: userId } });
  }

  /** Chỉ kiểm tra tồn tại + quyền — không kéo toàn bộ payload. */
  existsOwned(id: string, userId: string, db: Db = this.prisma.client) {
    return db.aIJob.findFirst({
      where: { id, requestedById: userId },
      select: { id: true },
    });
  }

  /** Job sinh nội dung đang chạy cho (course, type, params) — chống nộp trùng khi tạo. */
  findPendingGenerate(
    courseId: string,
    userId: string,
    params: Record<string, unknown>,
    db: Db = this.prisma.client,
    type: AIJobTypeName = 'GENERATE_LESSONS',
  ) {
    return db.aIJob.findFirst({
      where: {
        courseId,
        requestedById: userId,
        type,
        status: { in: ['QUEUED', 'RUNNING'] },
        inputParams: { equals: params as never },
        // Worker chết giữa chừng để lại job RUNNING mãi; quá hai lần hạn chót thì không coi là còn chạy,
        // nếu không người dùng không bao giờ sinh lại được với cùng tham số.
        queuedAt: { gte: new Date(Date.now() - 2 * env.AI_JOB_TIMEOUT_MS) },
      },
    });
  }

  /** Chương thuộc khoá người dùng được sửa (chủ, chưa xoá/đóng băng) — chống IDOR. */
  findWritableUnit(unitId: string, userId: string, db: Db = this.prisma.client) {
    return db.unit.findFirst({
      where: { id: unitId, course: writableCourseWhere(userId) },
      include: { course: { select: { language: true } } },
    });
  }

  /** Job sinh chương đang chờ/chạy — chống nộp trùng (job nền hoặc người dùng bấm hai lần). */
  /** Chương ngay sau `unitId` trong cùng khoá (theo orderIndex), kèm ngôn ngữ và chủ khoá. */
  async findNextUnit(unitId: string, db: Db = this.prisma.client) {
    const unit = await db.unit.findUnique({
      where: { id: unitId },
      select: { courseId: true, orderIndex: true },
    });
    if (!unit) return null;
    return db.unit.findFirst({
      where: { courseId: unit.courseId, orderIndex: { gt: unit.orderIndex } },
      orderBy: { orderIndex: 'asc' },
      include: { course: { select: { language: true, ownerId: true } } },
    });
  }

  findActiveUnitJob(unitId: string, db: Db = this.prisma.client) {
    return db.aIJob.findFirst({
      where: {
        unitId,
        type: 'GENERATE_UNIT',
        status: { in: ['QUEUED', 'RUNNING'] },
        queuedAt: { gte: new Date(Date.now() - 2 * env.AI_JOB_TIMEOUT_MS) },
      },
    });
  }

  create(
    data: {
      courseId: string;
      requestedById: string;
      type: AIJobTypeName;
      documentId?: string | null;
      unitId?: string;
      idempotencyKey: string;
      params: Record<string, unknown>;
      queuedAt: Date;
    },
    db: Db = this.prisma.client,
  ) {
    return db.aIJob.create({
      data: {
        id: newId(),
        courseId: data.courseId,
        requestedById: data.requestedById,
        type: data.type,
        documentId: data.documentId ?? null,
        unitId: data.unitId,
        idempotencyKey: data.idempotencyKey,
        inputParams: data.params as never,
        queuedAt: data.queuedAt,
      },
    });
  }

  /** Bài học chưa xóa thuộc đúng khóa học (khóa học đã được kiểm chủ sở hữu ở service). */
  lessonInCourse(lessonId: string, courseId: string, db: Db = this.prisma.client) {
    return db.lesson.findFirst({
      where: { id: lessonId, courseId, deletedAt: null },
      select: { id: true },
    });
  }

  listOwned(userId: string, courseId?: string, db: Db = this.prisma.client) {
    return db.aIJob.findMany({
      where: { requestedById: userId, ...(courseId ? { courseId } : {}) },
      orderBy: { queuedAt: 'desc' },
      take: 50,
    });
  }

  /**
   * Huỷ job đang QUEUED/RUNNING — MỘT câu UPDATE có điều kiện. Lọc `requestedById` trong `where`
   * nên vẫn chống IDOR; trả `null` khi không có dòng nào khớp (không tồn tại / sai trạng thái).
   */
  cancelIfQueuedOrRunning(id: string, userId: string, db: Db = this.prisma.client) {
    return db.aIJob
      .update({
        where: { id, requestedById: userId, status: { in: ['QUEUED', 'RUNNING'] } },
        data: { status: 'CANCELLED' },
      })
      .catch(() => null);
  }
}
