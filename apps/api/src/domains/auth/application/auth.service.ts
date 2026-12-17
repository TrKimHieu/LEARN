import { Injectable, Logger } from '@nestjs/common';
import { randomBytes, createHash } from 'crypto';
import { newId, hashPassword, verifyPassword } from '@learn/db';
import type { RegisterInput, LoginInput, PatchMeInput, UserPublic } from '@learn/contracts';
import { ApiError } from '../../../core/exceptions/errors';
import { AuditService, SecurityService } from '../../../core/security';
import { MailService } from '../../../infra/mail/mail.service';
import { PrismaService, RedisService } from '../../../infra/services';
import { env } from '../../../environment';
import { NotificationsService } from '../../notifications/application/notifications.service';
import { UsageService } from '../../subscriptions/application/usage.service';
import { SubscriptionRepository } from '../../subscriptions/infrastructure/repositories/subscription.repository';
import { PlanRepository } from '../../subscriptions/infrastructure/repositories/plan.repository';
import { UserRepository } from '../infrastructure/repositories/user.repository';
import { RefreshTokenRepository } from '../infrastructure/repositories/refresh-token.repository';
import { PasswordResetRepository } from '../infrastructure/repositories/password-reset.repository';
import {
  createResetToken,
  hashResetToken,
  isResetTokenUsable,
  resetLink,
} from '../infrastructure/repositories/password-reset-token';
import { createOtp, otpMatches } from '../infrastructure/repositories/email-otp';

const DAY_MS = 86_400_000;

/** Tối đa ngần này thư đặt lại mật khẩu cho MỘT email mỗi giờ — chặn dùng form để spam hộp thư. */
const RESET_MAIL_PER_HOUR = 3;
/** Thư mã xác minh tối đa mỗi giờ cho một người dùng. */
const VERIFY_MAIL_PER_HOUR = 5;
/** Mã OTP sống 15 phút; nhập sai quá 5 lần thì mã bị huỷ, phải xin mã mới. */
const OTP_TTL_SEC = 900;
const OTP_MAX_TRIES = 5;
/** Token vừa bị thay khi xoay vòng vẫn đổi được trong khoảng này (client mất phản hồi refresh). */
const REFRESH_REUSE_GRACE_MS = 60_000;

/**
 * Hash argon2id của một mật khẩu không ai dùng, tính một lần lúc khởi động.
 *
 * Dùng để so mật khẩu khi **email không tồn tại**. Nếu bỏ qua bước xác minh trong trường hợp
 * đó — như bản trước — thì đăng nhập với email lạ trả về sau ~1ms, còn email có thật mất
 * ~100ms vì phải chạy argon2. Chênh lệch đó đo được từ bên ngoài và biến form đăng nhập
 * thành công cụ dò xem một email đã đăng ký hay chưa. Chạy verify giả làm hai nhánh tốn
 * thời gian như nhau.
 */
const dummyHashPromise = hashPassword(randomBytes(32).toString('base64url'));

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly users: UserRepository,
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly subscriptions: SubscriptionRepository,
    private readonly plans: PlanRepository,
    private readonly prisma: PrismaService,
    private readonly security: SecurityService,
    private readonly usage: UsageService,
    private readonly passwordResets: PasswordResetRepository,
    private readonly mail: MailService,
    private readonly redis: RedisService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async register(input: RegisterInput) {
    const passwordHash = await hashPassword(input.password);

    // `findByEmail` rồi `create` là kiểm-tra-rồi-ghi: hai lượt đăng ký cùng email trong cùng
    // khoảnh khắc đều thấy "chưa tồn tại" và cùng INSERT. Ràng buộc unique trên `User.email`
    // mới là thứ quyết định; bắt P2002 ở đây để lượt thua vẫn nhận 409 thay vì 500.
    const user = await this.users
      .create({
        email: input.email,
        passwordHash,
        displayName: input.displayName,
        locale: input.locale,
      })
      .catch((e: unknown) => {
        if (isUniqueViolation(e)) throw ApiError.conflict('Email đã được đăng ký.');
        throw e;
      });

    // Gắn gói mặc định FREE cho người dùng mới (HANDBOOK §11).
    await this.ensureSubscription(user.id);
    // Chưa cấp phiên: phiên chỉ có sau khi nhập đúng mã OTP (`verifyEmail`). Chờ mã được lưu
    // xong mới trả về, để màn nhập mã không chạy trước mã. Gửi thư lỗi thì người dùng bấm
    // "Gửi lại mã" — không làm hỏng lượt đăng ký.
    await this.sendVerificationCode(user.id).catch((e: unknown) =>
      this.logger.warn(`Không gửi được mã xác minh cho ${user.id}: ${String(e)}`),
    );

    return { user: toPublic(user), verificationRequired: true as const };
  }

  async login(input: LoginInput, userAgent?: string, ip?: string) {
    const user = await this.users.findByEmail(input.email);
    // Luôn chạy verify — kể cả khi không có user — để thời gian phản hồi không tiết lộ
    // email nào đã đăng ký. Xem `dummyHashPromise`.
    const valid = await safeVerify(user?.passwordHash ?? (await dummyHashPromise), input.password);
    if (!user || !valid) throw ApiError.unauthenticated('Email hoặc mật khẩu không đúng.');
    // Chỉ báo sau khi mật khẩu đúng, nên không lộ thêm gì về email. Còn mã sống thì giữ mã đó
    // (gửi mã mới sẽ làm mã trong thư trước mất hiệu lực).
    if (!user.emailVerifiedAt) {
      if (!(await this.redis.client.exists(`otp:verify:${user.id}`))) {
        await this.sendVerificationCode(user.id).catch(() => undefined);
      }
      throw new ApiError(
        403,
        'EMAIL_NOT_VERIFIED',
        'Email chưa được xác minh. Nhập mã 6 số đã gửi tới hộp thư của bạn.',
        { email: user.email },
      );
    }

    const accessToken = await this.security.signAccessToken({
      sub: user.id,
      role: user.role,
      email: user.email,
    });
    const { token, hashed } = this.issueRefreshToken(user.id, ip, userAgent);
    await this.refreshTokens.create(hashed);

    return { user: toPublic(user), accessToken, refreshToken: token };
  }

  async refresh(rawToken: string, userAgent?: string, ip?: string) {
    const tokenHash = hashToken(rawToken);
    const stored = await this.refreshTokens.findByHash(tokenHash);
    if (!stored) throw ApiError.unauthenticated();

    // Ân hạn: token vừa bị thay khi xoay vòng nhưng client mất phản hồi (rớt mạng, timeout) và gửi
    // lại. Chỉ khi family còn token sống — đã đăng xuất thì vẫn từ chối.
    const inGrace =
      stored.revokedAt &&
      stored.replacedAt &&
      Date.now() - stored.replacedAt.getTime() <= REFRESH_REUSE_GRACE_MS &&
      (await this.refreshTokens.familyActive(stored.familyId));
    if (stored.revokedAt && !inGrace) {
      // Tái sử dụng token đã thu hồi → thu hồi cả family (HANDBOOK §10.1)
      await this.refreshTokens.revokeFamily(stored.familyId);
      throw ApiError.unauthenticated('Phiên đã hết hạn, vui lòng đăng nhập lại.');
    }
    if (stored.expiresAt < new Date()) {
      await this.refreshTokens.revokeById(stored.id);
      throw ApiError.unauthenticated();
    }

    const user = await this.users.findById(stored.userId);
    // Phiên cũ của tài khoản chưa xác minh (từ trước khi bắt buộc OTP) cũng phải dừng ở đây.
    if (!user || !user.emailVerifiedAt) throw ApiError.unauthenticated();

    // Xoay vòng: tạo token mới cùng family, thu hồi token cũ.
    const next = this.issueRefreshToken(user.id, ip, userAgent, stored.familyId);
    await this.prisma.client.$transaction(async (tx) => {
      if (!stored.revokedAt) await this.refreshTokens.markReplaced(stored.id, tx);
      await this.refreshTokens.create(next.hashed, tx);
    });

    const accessToken = await this.security.signAccessToken({
      sub: user.id,
      role: user.role,
      email: user.email,
    });
    return { user: toPublic(user), accessToken, refreshToken: next.token };
  }

  async me(userId: string) {
    const user = await this.users.findById(userId);
    if (!user) throw ApiError.notFound();

    const [subscription, usage] = await Promise.all([
      this.subscriptions.findFirstWithPlan(userId),
      // Trước đây trả `usage: {}` cứng, nên dải hạn mức trong Settings không bao giờ có số.
      this.usage.snapshot(userId),
    ]);

    return {
      user: toPublic(user),
      plan: { code: subscription?.plan.code ?? 'FREE', name: subscription?.plan.name ?? 'Free' },
      usage,
    };
  }

  async patchMe(userId: string, body: PatchMeInput) {
    const user = await this.users.update(userId, body);
    return { user: toPublic(user) };
  }

  /** Đổi mật khẩu: thu hồi mọi phiên, rồi cấp phiên mới cho máy đang dùng (giữ đăng nhập). */
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    userAgent?: string,
    ip?: string,
  ) {
    const user = await this.users.findById(userId);
    if (!user) throw ApiError.notFound();
    const ok = await safeVerify(user.passwordHash, currentPassword);
    // 401, không phải 403: người gọi đã đăng nhập nhưng chưa chứng minh được danh tính cho
    // thao tác nhạy cảm này. 403 nghĩa là "đã biết bạn là ai và bạn không được phép".
    if (!ok) throw ApiError.unauthenticated('Mật khẩu hiện tại không đúng.');
    const passwordHash = await hashPassword(newPassword);

    // Đổi hash + thu hồi mọi phiên khác trong CÙNG một transaction — đổi mật khẩu thành
    // công nhưng token cũ vẫn sống nếu câu thứ hai lỗi là lỗ hổng.
    const next = this.issueRefreshToken(user.id, ip, userAgent);
    await this.prisma.client.$transaction(async (tx) => {
      await this.users.updatePasswordHash(userId, passwordHash, tx);
      await this.refreshTokens.revokeAllForUser(userId, tx);
      await this.refreshTokens.create(next.hashed, tx);
    });

    const accessToken = await this.security.signAccessToken({
      sub: user.id,
      role: user.role,
      email: user.email,
    });
    return { user: toPublic(user), accessToken, refreshToken: next.token };
  }

  /**
   * FR-AUTH-07 bước 1. Controller trả cùng một câu 200 dù email có tồn tại hay không.
   *
   * Thời gian phản hồi cũng phải như nhau: nhánh email thật còn ghi DB, gọi Redis và gửi thư —
   * chờ xong mới trả thì chỉ cần đo thời gian là biết email nào đã đăng ký. Nên request chỉ chờ
   * bước tra cứu (giống hệt ở hai nhánh), phần còn lại chạy nền.
   */
  async requestPasswordReset(email: string, ip?: string): Promise<void> {
    const user = await this.users.findByEmail(email);
    if (!user) return;
    void this.issuePasswordReset(user, ip).catch((err: unknown) => {
      this.logger.error(
        `Không phát được thư đặt lại mật khẩu: ${err instanceof Error ? err.message : 'lỗi không rõ'}`,
      );
    });
  }

  private async issuePasswordReset(
    user: { id: string; email: string; displayName: string },
    ip?: string,
  ): Promise<void> {
    const email = user.email;
    const { token, tokenHash } = createResetToken();

    // Chặn theo email (ngoài chặn theo IP ở controller): một người không thể dùng form này để
    // dội hàng loạt thư vào hộp thư của người khác từ nhiều IP.
    const sent = await this.redis.incrWithTtl(`pwreset:${hashResetToken(email)}`, 3600);
    if (sent > RESET_MAIL_PER_HOUR) return;

    await this.prisma.client.$transaction(async (tx) => {
      // Mỗi lúc chỉ một đường dẫn còn hiệu lực: thư cũ nằm trong hộp thư không còn dùng được.
      await this.passwordResets.invalidateAllForUser(user.id, tx);
      await this.passwordResets.create(
        {
          userId: user.id,
          tokenHash,
          expiresAt: new Date(Date.now() + env.PASSWORD_RESET_TTL_MIN * 60_000),
        },
        tx,
      );
    });

    const link = resetLink(env.APP_URL, token);
    // Mã 6 số cho app mobile (đặt lại ngay trong app, không cần mở web). Cùng hạn với đường dẫn.
    const otp = createOtp();
    await this.redis.client.set(
      `otp:reset:${user.id}`,
      otp.codeHash,
      'EX',
      env.PASSWORD_RESET_TTL_MIN * 60,
    );
    await this.redis.client.del(`otp:reset:${user.id}:tries`);
    await this.mail.send({
      to: user.email,
      subject: 'Đặt lại mật khẩu LEARN',
      text: [
        `Chào ${user.displayName},`,
        ``,
        `Có yêu cầu đặt lại mật khẩu cho tài khoản LEARN của bạn.`,
        ``,
        `Trên app LEARN, nhập mã: ${otp.code}`,
        ``,
        `Hoặc mở đường dẫn dưới đây trên trình duyệt`,
        `(hiệu lực ${env.PASSWORD_RESET_TTL_MIN} phút, dùng được một lần):`,
        ``,
        link,
        ``,
        `Nếu bạn không yêu cầu, hãy bỏ qua thư này. Mật khẩu hiện tại vẫn giữ nguyên.`,
      ].join('\n'),
      secretLink: link,
    });
    await this.audit.log({
      actorId: user.id,
      action: 'auth.password_reset_requested',
      entityType: 'User',
      entityId: user.id,
      ipAddress: ip,
    });
  }

  /**
   * FR-AUTH-07 bước 2. Token sai, hết hạn hay đã dùng đều trả CÙNG một lỗi — không cho người dò
   * biết token từng tồn tại. Đặt lại xong thì thu hồi mọi phiên: ai đang giữ phiên cũ (có thể
   * chính là kẻ đã chiếm tài khoản) bị đăng xuất.
   */
  async resetPassword(token: string, newPassword: string, ip?: string): Promise<void> {
    const invalid = () =>
      ApiError.badRequest('Đường dẫn đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.');
    const record = await this.passwordResets.findByHash(hashResetToken(token));
    if (!record || !isResetTokenUsable(record)) throw invalid();

    const passwordHash = await hashPassword(newPassword);
    await this.prisma.client.$transaction(async (tx) => {
      // Điều kiện nằm trong câu UPDATE: hai request cùng token chỉ một cái qua được.
      if (!(await this.passwordResets.markUsed(record.id, tx))) throw invalid();
      await this.users.updatePasswordHash(record.userId, passwordHash, tx);
      await this.passwordResets.invalidateAllForUser(record.userId, tx);
      await this.refreshTokens.revokeAllForUser(record.userId, tx);
    });
    await this.audit.log({
      actorId: record.userId,
      action: 'auth.password_reset',
      entityType: 'User',
      entityId: record.userId,
      ipAddress: ip,
    });
  }

  /** Đặt lại mật khẩu bằng mã 6 số trong thư. Mọi trường hợp sai trả CÙNG một lỗi. */
  async resetPasswordWithCode(
    email: string,
    code: string,
    newPassword: string,
    ip?: string,
  ): Promise<void> {
    const invalid = () => ApiError.badRequest('Mã không đúng hoặc đã hết hạn.');
    const user = await this.users.findByEmail(email);
    if (!user) throw invalid();
    const key = `otp:reset:${user.id}`;
    await this.checkOtp(key, code, invalid);

    const passwordHash = await hashPassword(newPassword);
    await this.prisma.client.$transaction(async (tx) => {
      await this.users.updatePasswordHash(user.id, passwordHash, tx);
      await this.passwordResets.invalidateAllForUser(user.id, tx);
      await this.refreshTokens.revokeAllForUser(user.id, tx);
    });
    await this.redis.client.del(key);
    await this.audit.log({
      actorId: user.id,
      action: 'auth.password_reset',
      entityType: 'User',
      entityId: user.id,
      ipAddress: ip,
    });
  }

  /** Gửi mã xác minh email. Đã xác minh thì không gửi. */
  async sendVerificationCode(userId: string): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user || user.emailVerifiedAt) return;
    const sent = await this.redis.incrWithTtl(`verifymail:${userId}`, 3600);
    if (sent > VERIFY_MAIL_PER_HOUR) {
      throw ApiError.badRequest('Bạn đã xin mã quá nhiều lần. Thử lại sau một giờ.');
    }
    const otp = createOtp();
    await this.redis.client.set(`otp:verify:${userId}`, otp.codeHash, 'EX', OTP_TTL_SEC);
    await this.redis.client.del(`otp:verify:${userId}:tries`);
    await this.mail.send({
      to: user.email,
      subject: `Mã xác minh LEARN: ${otp.code}`,
      text: [
        `Chào ${user.displayName},`,
        ``,
        `Mã xác minh email của bạn là: ${otp.code}`,
        ``,
        `Mã có hiệu lực 15 phút. Nếu bạn không đăng ký LEARN, hãy bỏ qua thư này.`,
      ].join('\n'),
    });
  }

  /** Xin lại mã theo email (công khai). Email lạ hoặc đã xác minh: im lặng, không lộ gì. */
  async sendVerificationCodeTo(email: string): Promise<void> {
    const user = await this.users.findByEmail(email);
    if (user) await this.sendVerificationCode(user.id);
  }

  /** Đúng mã → đánh dấu đã xác minh và cấp phiên đầu tiên (thay cho phiên lúc đăng ký). */
  async verifyEmail(email: string, code: string, userAgent?: string, ip?: string) {
    const invalid = () => ApiError.badRequest('Mã không đúng hoặc đã hết hạn.');
    const found = await this.users.findByEmail(email);
    if (!found || found.emailVerifiedAt) throw invalid();
    const key = `otp:verify:${found.id}`;
    await this.checkOtp(key, code, invalid);
    const user = await this.users.markEmailVerified(found.id);
    await this.redis.client.del(key);

    const accessToken = await this.security.signAccessToken({
      sub: user.id,
      role: user.role,
      email: user.email,
    });
    const { token, hashed } = this.issueRefreshToken(user.id, ip, userAgent);
    await this.refreshTokens.create(hashed);
    return { user: toPublic(user), accessToken, refreshToken: token };
  }

  /** Xoá tài khoản (yêu cầu của App Store / Google Play): xác nhận mật khẩu, xoá mềm + ẩn danh. */
  async deleteAccount(userId: string, password: string, ip?: string): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user) throw ApiError.notFound();
    if (!(await safeVerify(user.passwordHash, password))) {
      throw ApiError.unauthenticated('Mật khẩu không đúng.');
    }
    // User chỉ soft delete nên cascade của DB không chạy: gỡ nội dung và quyền tường minh.
    const pushIds = await this.prisma.client.$transaction(async (tx) => {
      const now = new Date();
      const owned = await tx.course.findMany({
        where: { ownerId: userId, deletedAt: null },
        select: { id: true, title: true, members: { select: { userId: true } } },
      });
      const notified: string[] = [];
      for (const course of owned) {
        const memberIds = course.members.map((m) => m.userId).filter((id) => id !== userId);
        notified.push(
          ...(await this.notifications.notify(tx, memberIds, 'COURSE_DELETED', {
            courseId: course.id,
            courseTitle: course.title,
            actorName: user.displayName,
          })),
        );
      }
      const ownedIds = owned.map((c) => c.id);
      await tx.course.updateMany({ where: { id: { in: ownedIds } }, data: { deletedAt: now } });
      await tx.courseShareLink.updateMany({
        where: { courseId: { in: ownedIds }, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.courseMember.deleteMany({
        where: { OR: [{ courseId: { in: ownedIds } }, { userId }] },
      });
      await tx.deck.updateMany({ where: { userId, deletedAt: null }, data: { deletedAt: now } });
      await tx.pushToken.deleteMany({ where: { userId } });
      await tx.notification.deleteMany({ where: { userId } });
      await this.users.softDelete(userId, tx);
      await this.refreshTokens.revokeAllForUser(userId, tx);
      await this.passwordResets.invalidateAllForUser(userId, tx);
      return notified;
    });
    await this.notifications.enqueuePush(pushIds);
    await this.audit.log({
      actorId: userId,
      action: 'auth.account_deleted',
      entityType: 'User',
      entityId: userId,
      ipAddress: ip,
    });
  }

  /** Kiểm mã OTP; sai quá OTP_MAX_TRIES lần thì huỷ mã (chống dò 10^6 mã). */
  private async checkOtp(key: string, code: string, invalid: () => Error): Promise<void> {
    const tries = await this.redis.incrWithTtl(`${key}:tries`, OTP_TTL_SEC);
    if (tries > OTP_MAX_TRIES) {
      await this.redis.client.del(key);
      throw invalid();
    }
    if (!otpMatches(code, await this.redis.client.get(key))) throw invalid();
    await this.redis.client.del(`${key}:tries`);
  }

  async revokeToken(rawToken: string) {
    await this.refreshTokens.revokeByTokenHash(hashToken(rawToken));
  }

  async revokeAllForUser(userId: string) {
    await this.refreshTokens.revokeAllForUser(userId);
  }

  /** Sinh refresh token mới. Thuần đồng bộ — không có gì để `await`. */
  private issueRefreshToken(
    userId: string,
    ip?: string,
    userAgent?: string,
    familyId?: string,
  ): {
    token: string;
    hashed: {
      id: string;
      userId: string;
      tokenHash: string;
      familyId: string;
      expiresAt: Date;
      ipAddress?: string;
      userAgent?: string;
    };
  } {
    const token = randomBytes(32).toString('base64url');
    const id = newId();
    return {
      token,
      hashed: {
        id,
        userId,
        tokenHash: hashToken(token),
        familyId: familyId ?? id,
        // Trước đây hardcode 30 ngày ở ba chỗ, trong khi `REFRESH_TOKEN_TTL_DAYS` được khai
        // báo và validate nhưng không ai đọc — đổi biến môi trường không có tác dụng gì.
        expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * DAY_MS),
        ipAddress: ip,
        userAgent,
      },
    };
  }

  private async ensureSubscription(userId: string) {
    const freePlan = await this.plans.findFree();
    if (!freePlan) return;
    const now = new Date();
    await this.subscriptions.create({
      userId,
      planId: freePlan.id,
      status: 'ACTIVE',
      currentPeriodStart: now,
      currentPeriodEnd: new Date(now.getTime() + 30 * DAY_MS),
    });
  }
}

const isUniqueViolation = (e: unknown): boolean =>
  !!e && typeof e === 'object' && (e as { code?: unknown }).code === 'P2002';

/**
 * `verify` của @node-rs/argon2 **ném lỗi** khi chuỗi hash dị dạng thay vì trả `false`.
 * Một dòng User có hash hỏng (nhập liệu thủ công, migrate lỗi) sẽ biến đăng nhập thành 500.
 */
async function safeVerify(hash: string, password: string): Promise<boolean> {
  try {
    return await verifyPassword(hash, password);
  } catch {
    return false;
  }
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function toPublic(user: {
  id: string;
  email: string;
  displayName: string;
  role: 'LEARNER' | 'ADMIN';
  locale: string;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  reviewReminder?: boolean;
}): UserPublic {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    locale: user.locale as 'vi' | 'en',
    emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
    reviewReminder: user.reviewReminder ?? true,
  };
}
