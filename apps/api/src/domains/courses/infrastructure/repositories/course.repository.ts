import { Injectable } from '@nestjs/common';
import { newId } from '@learn/db';
import type { CourseStatus, Prisma } from '@learn/db';
import { PrismaService, type Db } from '../../../../infra/services';

/**
 * Quyền trên khoá học (chia sẻ khoá học). Lọc ngay trong truy vấn — chống IDOR (AGENTS.md).
 * Đọc: chủ hoặc thành viên (`CourseMember`). Chủ vẫn đọc được khoá đã đóng băng.
 */
export function readableCourseWhere(userId: string): Prisma.CourseWhereInput {
  return { deletedAt: null, OR: [{ ownerId: userId }, { members: { some: { userId } } }] };
}

/** Sửa: chỉ chủ, và khoá chưa bị chủ đóng băng (`ownerHiddenAt`). */
export function writableCourseWhere(userId: string): Prisma.CourseWhereInput {
  return { deletedAt: null, ownerId: userId, ownerHiddenAt: null };
}

@Injectable()
export class CourseRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Khoá học người dùng được sửa (chủ, chưa đóng băng) — lọc ngay tại truy vấn (chống IDOR). */
  findWritable(courseId: string, userId: string, db: Db = this.prisma.client) {
    return db.course.findFirst({ where: { id: courseId, ...writableCourseWhere(userId) } });
  }

  /** Khoá học người dùng được học (chủ hoặc thành viên), kèm tên chủ. */
  findReadable(courseId: string, userId: string, db: Db = this.prisma.client) {
    return db.course.findFirst({
      where: { id: courseId, ...readableCourseWhere(userId) },
      include: { owner: { select: { displayName: true } } },
    });
  }

  /** Đếm khoá học người dùng đang học (sở hữu chưa đóng băng + được chia sẻ) — progress overview. */
  countReadable(userId: string, db: Db = this.prisma.client) {
    return db.course.count({ where: listedCourseWhere(userId) });
  }

  /** Danh sách khoá học kèm số bài học (chưa xoá) — dùng cho màn tiến độ theo khoá. */
  findManyWithLessonCount(userId: string, db: Db = this.prisma.client) {
    return db.course.findMany({
      where: listedCourseWhere(userId),
      select: {
        id: true,
        title: true,
        _count: { select: { lessons: { where: { deletedAt: null } } } },
      },
    });
  }

  /** Danh sách khoá học của người dùng (sở hữu + được chia sẻ), mới sửa nhất đứng đầu. */
  findManyForUser(userId: string, db: Db = this.prisma.client) {
    return db.course.findMany({
      where: listedCourseWhere(userId),
      include: { owner: { select: { displayName: true } } },
      orderBy: { updatedAt: 'desc' },
    });
  }

  create(
    input: { ownerId: string; title: string; description: string | null; language: 'vi' | 'en' },
    db: Db,
  ) {
    return db.course.create({ data: { id: newId(), ...input } });
  }

  update(
    courseId: string,
    data: {
      title?: string;
      description?: string | null;
      status?: CourseStatus;
      code?: string | null;
      coverImage?: string | null;
    },
    db: Db = this.prisma.client,
  ) {
    return db.course.update({ where: { id: courseId }, data });
  }

  // ── aggregate cho danh sách / chi tiết khoá học ─────────────────────────

  /** Số Lesson còn sống trong Course — bảo toàn ràng buộc deletedAt giống service cũ. */
  countLessons(courseId: string, db: Db = this.prisma.client) {
    return db.lesson.count({ where: { courseId, deletedAt: null } });
  }

  /** Số Lesson còn sống gộp theo từng course — thay cho N câu COUNT. */
  lessonCounts(courseIds: string[], db: Db = this.prisma.client) {
    return db.lesson.groupBy({
      by: ['courseId'],
      where: { courseId: { in: courseIds }, deletedAt: null },
      _count: { _all: true },
    });
  }

  documentCounts(courseIds: string[], db: Db = this.prisma.client) {
    return db.document.groupBy({
      by: ['courseId'],
      where: { courseId: { in: courseIds } },
      _count: { _all: true },
    });
  }

  completedProgressCounts(userId: string, courseIds: string[], db: Db = this.prisma.client) {
    return db.learningProgress.groupBy({
      by: ['courseId'],
      where: { userId, courseId: { in: courseIds }, status: 'COMPLETED' },
      _count: { _all: true },
    });
  }

  /** Số bài học đã hoàn thành của một người trong một khoá học. */
  countCompletedProgress(userId: string, courseId: string, db: Db = this.prisma.client) {
    return db.learningProgress.count({
      where: { userId, courseId, status: 'COMPLETED' },
    });
  }

  /** Điểm trung bình (0-100%) của một người trong course — aggregate trong Postgres. */
  averageScore(userId: string, courseId: string, db: Db = this.prisma.client) {
    return db.submission.aggregate({
      where: { userId, exercise: { lesson: { courseId } } },
      _avg: { score: true },
    });
  }
}

/** Khoá hiện trong danh sách: của mình (trừ khoá đã đóng băng) hoặc được chia sẻ. */
function listedCourseWhere(userId: string) {
  return {
    deletedAt: null,
    OR: [{ ownerId: userId, ownerHiddenAt: null }, { members: { some: { userId } } }],
  };
}
