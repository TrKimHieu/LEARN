import { Injectable } from '@nestjs/common';
import { newId, type Prisma } from '@learn/db';
import type {
  AdminReportList,
  BlockedUsers,
  CreateReportInput,
  ResolveReportInput,
} from '@learn/contracts';
import { ApiError } from '../../../core/exceptions/errors';
import { AuditService } from '../../../core/security';
import { PrismaService } from '../../../infra/services';
import { readableCourseWhere } from '../../courses/infrastructure/repositories/course.repository';
import { NotificationsService } from '../../notifications/application/notifications.service';
import { severTies } from '../infrastructure/blocks.repository';

const ADMIN_ACTOR = 'Quản trị viên LEARN';
const EXCERPT_LENGTH = 500;
const ENTITY = { COURSE: 'Course', USER: 'User', LESSON: 'Lesson', CARD: 'Flashcard' } as const;

/** Báo cáo vi phạm, chặn người dùng và xử lý của admin (Apple 1.2, Điều khoản mục "Chia sẻ"). */
@Injectable()
export class ModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  private get db() {
    return this.prisma.client;
  }

  async report(userId: string, input: CreateReportInput): Promise<{ ok: true }> {
    // Nội dung AI: chụp lại đoạn bị báo cáo, vì bài/thẻ có thể bị sửa hoặc xoá trước khi admin xem.
    let excerpt: string | null = null;
    if (input.targetType === 'LESSON') {
      const lesson = await this.db.lesson.findFirst({
        where: { id: input.targetId, deletedAt: null, course: readableCourseWhere(userId) },
        select: { title: true, contentMd: true },
      });
      if (!lesson) throw ApiError.notFound('Không tìm thấy bài học.');
      excerpt = `${lesson.title}\n${lesson.contentMd}`;
    } else if (input.targetType === 'CARD') {
      const where = { id: input.targetId, userId };
      const select = { front: true, back: true } as const;
      const card =
        (await this.db.flashcard.findFirst({ where, select })) ??
        (await this.db.flashcardDraft.findFirst({ where, select }));
      if (!card) throw ApiError.notFound('Không tìm thấy thẻ.');
      excerpt = `${card.front}\n${card.back}`;
    } else if (input.targetType === 'COURSE') {
      const course = await this.db.course.findFirst({
        where: { id: input.targetId, deletedAt: null },
        select: { ownerId: true },
      });
      if (!course) throw ApiError.notFound('Không tìm thấy khóa học.');
      if (course.ownerId === userId)
        throw ApiError.badRequest('Không thể báo cáo khoá của chính bạn.');
    } else {
      if (input.targetId === userId) throw ApiError.badRequest('Không thể báo cáo chính bạn.');
      const user = await this.db.user.findFirst({
        where: { id: input.targetId, deletedAt: null },
        select: { id: true },
      });
      if (!user) throw ApiError.notFound('Không tìm thấy người dùng.');
    }
    // Báo cáo lặp lại khi cái cũ chưa xử lý không tạo thêm dòng. Bài học thì so cả nội dung: báo lỗi
    // hai câu hỏi khác nhau của một bài là hai việc.
    const open = await this.db.contentReport.findFirst({
      where: {
        reporterId: userId,
        targetType: input.targetType,
        targetId: input.targetId,
        status: 'OPEN',
        ...(input.targetType === 'LESSON' && input.detail
          ? { detail: { startsWith: input.detail } }
          : {}),
      },
      select: { id: true },
    });
    if (!open) {
      await this.db.contentReport.create({
        data: {
          id: newId(),
          reporterId: userId,
          targetType: input.targetType,
          targetId: input.targetId,
          reason: input.reason,
          detail:
            [input.detail, excerpt?.slice(0, EXCERPT_LENGTH)].filter(Boolean).join('\n---\n') ||
            null,
        },
      });
    }
    return { ok: true };
  }

  async block(userId: string, targetId: string): Promise<{ ok: true }> {
    if (targetId === userId) throw ApiError.badRequest('Không thể chặn chính bạn.');
    const target = await this.db.user.findFirst({
      where: { id: targetId, deletedAt: null },
      select: { id: true },
    });
    if (!target) throw ApiError.notFound('Không tìm thấy người dùng.');
    await this.db.$transaction(async (tx) => {
      await tx.userBlock.createMany({
        data: [{ id: newId(), blockerId: userId, blockedId: targetId }],
        skipDuplicates: true,
      });
      await severTies(tx, userId, targetId);
    });
    return { ok: true };
  }

  async unblock(userId: string, targetId: string): Promise<{ ok: true }> {
    await this.db.userBlock.deleteMany({ where: { blockerId: userId, blockedId: targetId } });
    return { ok: true };
  }

  async blocked(userId: string): Promise<BlockedUsers> {
    const rows = await this.db.userBlock.findMany({
      where: { blockerId: userId },
      include: { blocked: { select: { id: true, displayName: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return {
      blocked: rows.map((r) => ({
        userId: r.blocked.id,
        displayName: r.blocked.displayName,
        blockedAt: r.createdAt.toISOString(),
      })),
    };
  }

  /** Báo cáo chưa xử lý trước, rồi 50 báo cáo đã xử lý gần nhất. */
  async adminList(): Promise<AdminReportList> {
    const include = { reporter: { select: { displayName: true } } } as const;
    const [open, done] = await Promise.all([
      this.db.contentReport.findMany({
        where: { status: 'OPEN' },
        include,
        orderBy: { createdAt: 'asc' },
      }),
      this.db.contentReport.findMany({
        where: { status: { not: 'OPEN' } },
        include,
        orderBy: { resolvedAt: 'desc' },
        take: 50,
      }),
    ]);
    const rows = [...open, ...done];
    const ids = (type: 'COURSE' | 'USER' | 'LESSON') =>
      rows.filter((r) => r.targetType === type).map((r) => r.targetId);
    const [courses, users, lessons] = await Promise.all([
      this.db.course.findMany({
        where: { id: { in: ids('COURSE') } },
        select: { id: true, title: true },
      }),
      this.db.user.findMany({
        where: { id: { in: ids('USER') } },
        select: { id: true, displayName: true },
      }),
      this.db.lesson.findMany({
        where: { id: { in: ids('LESSON') } },
        select: { id: true, title: true },
      }),
    ]);
    const labels = new Map<string, string>([
      ...courses.map((c): [string, string] => [c.id, c.title]),
      ...users.map((u): [string, string] => [u.id, u.displayName]),
      ...lessons.map((l): [string, string] => [l.id, l.title]),
    ]);
    return {
      reports: rows.map((r) => ({
        id: r.id,
        targetType: r.targetType,
        targetId: r.targetId,
        // Thẻ không có tên: nội dung đã chụp nằm ở `detail`.
        targetLabel: r.targetType === 'CARD' ? 'Thẻ AI' : (labels.get(r.targetId) ?? null),
        reason: r.reason,
        detail: r.detail,
        status: r.status,
        reporterName: r.reporter.displayName,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  /** Xử lý một báo cáo; REMOVE đóng luôn mọi báo cáo đang mở về cùng đối tượng. */
  async resolve(
    adminId: string,
    reportId: string,
    input: ResolveReportInput,
  ): Promise<{ ok: true }> {
    const report = await this.db.contentReport.findFirst({
      where: { id: reportId, status: 'OPEN' },
    });
    if (!report) throw ApiError.notFound('Không tìm thấy báo cáo đang mở.');
    // Bài và thẻ là của riêng người học: admin chỉ ghi nhận để chỉnh AI, không gỡ.
    if (input.action === 'REMOVE' && report.targetType !== 'COURSE' && report.targetType !== 'USER')
      throw ApiError.badRequest('Nội dung AI chỉ đánh dấu đã xem.');
    const now = new Date();
    const closed = { resolvedAt: now, resolvedById: adminId };

    if (input.action === 'DISMISS') {
      await this.db.contentReport.update({
        where: { id: reportId },
        data: { status: 'DISMISSED', ...closed },
      });
    } else {
      const pushIds = await this.db.$transaction(async (tx) => {
        const ids =
          report.targetType === 'COURSE'
            ? await this.removeCourse(tx, report.targetId, now)
            : await this.suspendUser(tx, report.targetId, now);
        await tx.contentReport.updateMany({
          where: { targetType: report.targetType, targetId: report.targetId, status: 'OPEN' },
          data: { status: 'REMOVED', ...closed },
        });
        return ids;
      });
      await this.notifications.enqueuePush(pushIds);
    }
    await this.audit.log({
      actorId: adminId,
      action: `moderation.report_${input.action.toLowerCase()}`,
      entityType: ENTITY[report.targetType],
      entityId: report.targetId,
      metadata: { reportId },
    });
    return { ok: true };
  }

  /** Gỡ khoá học vi phạm: giống chủ xoá khoá, thông báo nhân danh quản trị viên. */
  private async removeCourse(tx: Prisma.TransactionClient, courseId: string, now: Date) {
    const course = await tx.course.findFirst({
      where: { id: courseId, deletedAt: null },
      select: { title: true, members: { select: { userId: true } } },
    });
    if (!course) return [];
    await tx.course.update({ where: { id: courseId }, data: { deletedAt: now } });
    const ids = await this.notifications.notify(
      tx,
      course.members.map((m) => m.userId),
      'COURSE_DELETED',
      { courseId, courseTitle: course.title, actorName: ADMIN_ACTOR },
    );
    await tx.courseMember.deleteMany({ where: { courseId } });
    await tx.courseShareLink.updateMany({
      where: { courseId, revokedAt: null },
      data: { revokedAt: now },
    });
    return ids;
  }

  /**
   * Khoá tài khoản: không đăng nhập hay làm mới phiên được (access token còn lại hết hạn theo TTL);
   * nội dung đã chia sẻ không còn tới được người khác.
   */
  private async suspendUser(tx: Prisma.TransactionClient, userId: string, now: Date) {
    await tx.user.update({ where: { id: userId }, data: { suspendedAt: now } });
    await tx.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now },
    });
    await tx.courseShareLink.updateMany({
      where: { course: { ownerId: userId }, revokedAt: null },
      data: { revokedAt: now },
    });
    await tx.courseMember.deleteMany({ where: { course: { ownerId: userId } } });
    await tx.friendship.deleteMany({
      where: { OR: [{ requesterId: userId }, { addresseeId: userId }] },
    });
    await tx.pushToken.deleteMany({ where: { userId } });
    return [];
  }
}
