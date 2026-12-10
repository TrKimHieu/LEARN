import type { Prisma } from '@learn/db';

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
