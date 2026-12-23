import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { newId, type Prisma } from '@learn/db';
import type {
  CourseMembersResponse,
  JoinShareResponse,
  SharePreview,
  ShareLinkResponse,
} from '@learn/contracts';
import { ApiError } from '../../../core/exceptions/errors';
import { env } from '../../../environment';
import { ContentFilterService } from '../../../infra/moderation/content-filter.service';
import { PrismaService } from '../../../infra/services';
import { NotificationsService } from '../../notifications/application/notifications.service';
import { blockedBetween } from '../../moderation/infrastructure/blocks.repository';
import { writableCourseWhere } from '../infrastructure/repositories/course.repository';

const NO_COURSE = 'Không tìm thấy khóa học.';
const LINK_INVALID = 'Link chia sẻ không còn hiệu lực.';

/** Chia sẻ khoá học: bạn bè, link, đóng băng, xoá hẳn (docs/archive/root/superpowers/specs/2026-12-09-course-sharing-design.md). */
@Injectable()
export class SharingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly filter: ContentFilterService,
  ) {}

  private get db() {
    return this.prisma.client;
  }

  /** Chủ, khoá chưa đóng băng; kèm tên chủ cho payload thông báo. */
  private async writable(courseId: string, userId: string, db: Prisma.TransactionClient = this.db) {
    const course = await db.course.findFirst({
      where: { id: courseId, ...writableCourseWhere(userId) },
      include: { owner: { select: { displayName: true } } },
    });
    if (!course) throw ApiError.notFound(NO_COURSE);
    return course;
  }

  /** Chặn đưa nội dung phản cảm tới người khác. Gọi ngoài transaction: có gọi mạng. */
  private async assertShareable(userId: string, courseId: string) {
    const course = await this.db.course.findFirst({
      where: { id: courseId, ...writableCourseWhere(userId) },
      select: {
        title: true,
        lessons: { where: { deletedAt: null }, select: { title: true, contentMd: true } },
      },
    });
    if (!course) throw ApiError.notFound(NO_COURSE);
    const text = [course.title, ...course.lessons.flatMap((l) => [l.title, l.contentMd])].join(
      '\n',
    );
    if (await this.filter.flagged(text))
      throw ApiError.badRequest('Khoá học có nội dung không phù hợp nên chưa thể chia sẻ.');
  }

  private linkUrl(token: string) {
    return `${env.APP_URL}/share/${token}`;
  }

  async members(userId: string, courseId: string): Promise<CourseMembersResponse> {
    await this.writable(courseId, userId);
    const rows = await this.db.courseMember.findMany({
      where: { courseId },
      include: { user: { select: { displayName: true } } },
      orderBy: { addedAt: 'asc' },
    });
    return {
      members: rows.map((m) => ({
        userId: m.userId,
        displayName: m.user.displayName,
        source: m.source,
        addedAt: m.addedAt.toISOString(),
      })),
    };
  }

  /** Chỉ thêm người đang là bạn (ACCEPTED); id khác và người đã là thành viên bị bỏ qua. */
  async addMembers(
    userId: string,
    courseId: string,
    userIds: string[],
  ): Promise<{ added: number }> {
    await this.assertShareable(userId, courseId);
    const ids = await this.db.$transaction(async (tx) => {
      const course = await this.writable(courseId, userId, tx);
      const friendships = await tx.friendship.findMany({
        where: {
          status: 'ACCEPTED',
          OR: [
            { requesterId: userId, addresseeId: { in: userIds } },
            { addresseeId: userId, requesterId: { in: userIds } },
          ],
        },
        select: { requesterId: true, addresseeId: true },
      });
      const friends = friendships.map((f) =>
        f.requesterId === userId ? f.addresseeId : f.requesterId,
      );
      const existing = await tx.courseMember.findMany({
        where: { courseId, userId: { in: friends } },
        select: { userId: true },
      });
      const fresh = friends.filter((id) => !existing.some((e) => e.userId === id));
      // Lượt song song có thể đã chèn một phần: chỉ báo người thật sự được chèn ở lượt này.
      const inserted = await tx.courseMember.createManyAndReturn({
        data: fresh.map((id) => ({
          id: newId(),
          courseId,
          userId: id,
          source: 'FRIEND' as const,
          addedById: userId,
        })),
        skipDuplicates: true,
        select: { userId: true },
      });
      const added = inserted.map((m) => m.userId);
      return this.notifications.notify(tx, added, 'COURSE_SHARED', {
        courseId,
        courseTitle: course.title,
        actorName: course.owner.displayName,
      });
    });
    await this.notifications.enqueuePush(ids);
    return { added: ids.length };
  }

  async removeMember(userId: string, courseId: string, memberId: string): Promise<{ ok: true }> {
    const ids = await this.db.$transaction(async (tx) => {
      const course = await this.writable(courseId, userId, tx);
      const { count } = await tx.courseMember.deleteMany({ where: { courseId, userId: memberId } });
      if (count === 0) throw ApiError.notFound('Không tìm thấy người học này.');
      return this.notifications.notify(tx, [memberId], 'COURSE_ACCESS_REMOVED', {
        courseId,
        courseTitle: course.title,
        actorName: course.owner.displayName,
      });
    });
    await this.notifications.enqueuePush(ids);
    return { ok: true };
  }

  /** Thành viên tự gỡ khoá khỏi danh sách của mình; tiến độ giữ nguyên. */
  async leave(userId: string, courseId: string): Promise<{ ok: true }> {
    const { count } = await this.db.courseMember.deleteMany({
      where: { courseId, userId, course: { deletedAt: null } },
    });
    if (count === 0) throw ApiError.notFound(NO_COURSE);
    return { ok: true };
  }

  async getLink(userId: string, courseId: string): Promise<ShareLinkResponse> {
    await this.writable(courseId, userId);
    const link = await this.db.courseShareLink.findFirst({ where: { courseId, revokedAt: null } });
    return {
      link: link
        ? { url: this.linkUrl(link.token), createdAt: link.createdAt.toISOString() }
        : null,
    };
  }

  /** Tạo link mới; link đang dùng (nếu có) bị thu hồi trong cùng transaction. */
  async createLink(userId: string, courseId: string): Promise<ShareLinkResponse> {
    await this.assertShareable(userId, courseId);
    const link = await this.db.$transaction(async (tx) => {
      await this.writable(courseId, userId, tx);
      await tx.courseShareLink.updateMany({
        where: { courseId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return tx.courseShareLink.create({
        data: { id: newId(), courseId, token: randomBytes(16).toString('base64url') },
      });
    });
    return { link: { url: this.linkUrl(link.token), createdAt: link.createdAt.toISOString() } };
  }

  async revokeLink(userId: string, courseId: string): Promise<{ ok: true }> {
    await this.writable(courseId, userId);
    await this.db.courseShareLink.updateMany({
      where: { courseId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { ok: true };
  }

  /** Đóng băng: khoá biến khỏi danh sách của chủ, không ai sửa được, link ngừng nhận người mới. */
  async hide(userId: string, courseId: string): Promise<{ ok: true }> {
    await this.db.$transaction(async (tx) => {
      await this.writable(courseId, userId, tx);
      await tx.course.update({ where: { id: courseId }, data: { ownerHiddenAt: new Date() } });
      await tx.courseShareLink.updateMany({
        where: { courseId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
    return { ok: true };
  }

  async unhide(userId: string, courseId: string): Promise<{ ok: true }> {
    const { count } = await this.db.course.updateMany({
      where: { id: courseId, ownerId: userId, deletedAt: null },
      data: { ownerHiddenAt: null },
    });
    if (count === 0) throw ApiError.notFound(NO_COURSE);
    return { ok: true };
  }

  /** Link còn hiệu lực: chưa thu hồi, khoá còn sống và chưa đóng băng. */
  private async findLink(token: string) {
    return this.db.courseShareLink.findFirst({
      where: { token },
      include: {
        course: {
          include: {
            owner: { select: { displayName: true } },
            _count: { select: { lessons: { where: { deletedAt: null } } } },
          },
        },
      },
    });
  }

  async preview(userId: string, token: string): Promise<SharePreview> {
    const link = await this.findLink(token);
    const course = link?.course;
    const isOwner = course?.ownerId === userId;
    if (
      !link ||
      !course ||
      course.deletedAt ||
      (!isOwner && (link.revokedAt || course.ownerHiddenAt))
    )
      throw ApiError.notFound(LINK_INVALID);
    if (!isOwner && (await blockedBetween(this.db, userId, course.ownerId)))
      throw ApiError.notFound(LINK_INVALID);
    return {
      courseId: course.id,
      title: course.title,
      ownerName: course.owner.displayName,
      lessonCount: course._count.lessons,
    };
  }

  /**
   * Mở link: chủ đi thẳng tới khoá (và bỏ đóng băng, kể cả với link đã thu hồi);
   * người khác thành thành viên nếu link còn hiệu lực. Gọi lại nhiều lần vẫn một dòng.
   */
  async join(userId: string, token: string): Promise<JoinShareResponse> {
    const link = await this.findLink(token);
    const course = link?.course;
    if (!link || !course || course.deletedAt) throw ApiError.notFound(LINK_INVALID);
    if (course.ownerId === userId) {
      if (course.ownerHiddenAt) await this.unhide(userId, course.id);
      return { courseId: course.id, access: 'OWNER' };
    }
    if (link.revokedAt || course.ownerHiddenAt) throw ApiError.notFound(LINK_INVALID);
    if (await blockedBetween(this.db, userId, course.ownerId))
      throw ApiError.notFound(LINK_INVALID);
    await this.db.courseMember.createMany({
      data: [{ id: newId(), courseId: course.id, userId, source: 'LINK' }],
      skipDuplicates: true,
    });
    return { courseId: course.id, access: 'VIEWER' };
  }

  /** Xoá hẳn: soft delete + báo mọi thành viên + gỡ quyền, trong một transaction; push sau commit. */
  async deleteCourse(userId: string, courseId: string): Promise<{ ok: true }> {
    const ids = await this.db.$transaction(async (tx) => {
      const course = await this.writable(courseId, userId, tx);
      const members = await tx.courseMember.findMany({
        where: { courseId },
        select: { userId: true },
      });
      await tx.course.update({ where: { id: courseId }, data: { deletedAt: new Date() } });
      const notified = await this.notifications.notify(
        tx,
        members.map((m) => m.userId),
        'COURSE_DELETED',
        { courseId, courseTitle: course.title, actorName: course.owner.displayName },
      );
      await tx.courseMember.deleteMany({ where: { courseId } });
      await tx.courseShareLink.updateMany({
        where: { courseId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return notified;
    });
    await this.notifications.enqueuePush(ids);
    return { ok: true };
  }
}
