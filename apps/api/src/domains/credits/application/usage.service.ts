import { Injectable } from '@nestjs/common';
import { Prisma } from '@learn/db';
import { ApiError } from '../../../core/exceptions/errors';
import { env } from '../../../environment';
import { PrismaService, type Db } from '../../../infra/services';
import { UsageCounterRepository } from '../infrastructure/repositories/usage-counter.repository';

export type UsageMetricKey = 'COURSES_CREATED' | 'DOCUMENTS_UPLOADED';

export interface LimitConfig {
  limit: number;
  window: 'total' | 'month' | 'day';
}

/**
 * Giới hạn chống lạm dụng, chung cho mọi người. Thao tác AI không nằm ở đây: chúng trừ credit.
 * COURSES_CREATED đếm thẳng số khoá đang có (xoá khoá là trả lại suất); DOCUMENTS_UPLOADED cộng dồn
 * vào `UsageCounter` theo tháng, xoá tài liệu không trả lại.
 */
export const LIMITS: Record<UsageMetricKey, LimitConfig> = {
  COURSES_CREATED: { limit: 50, window: 'total' },
  DOCUMENTS_UPLOADED: { limit: 100, window: 'month' },
};

/** Áp hạn mức — HANDBOOK §11.3. Truy vấn đi qua repository; service chỉ giữ luồng transaction. */
@Injectable()
export class UsageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly usageCounter: UsageCounterRepository,
  ) {}

  async snapshot(
    userId: string,
  ): Promise<Record<string, { used: number; limit: number | null; window: string }>> {
    const keys = Object.keys(LIMITS) as UsageMetricKey[];
    const used = await Promise.all(
      keys.map((key) => this.currentUsage(this.prisma.client, userId, key, LIMITS[key].window)),
    );

    const out: Record<string, { used: number; limit: number | null; window: string }> = {};
    keys.forEach((key, i) => {
      const cfg = LIMITS[key];
      out[key] = { used: used[i] ?? 0, limit: cfg.limit, window: cfg.window };
    });
    return out;
  }

  /**
   * Chạy `work` **bên trong** hạn mức: kiểm tra và ghi nhận trong cùng một transaction.
   *
   * Bản trước là ba bước rời nhau — `assertNotExceeded()` → tạo bản ghi → `increment()`. Đó là
   * kiểm-tra-rồi-hành-động: N request đồng thời đều đọc thấy "còn suất" trước khi bất kỳ ai kịp
   * ghi, nên cả N đều đi qua.
   *
   * Cách sửa: một transaction giữ **advisory lock theo (userId, metric)**. Lock của Postgres
   * nằm ở tầng transaction nên tự nhả khi commit/rollback, kể cả khi tiến trình chết. Request
   * thứ hai chờ request thứ nhất commit xong mới đọc, nên nó thấy đúng con số đã tăng.
   *
   * Chỉ đặt vào đây thứ chạm DB. Gọi S3 hay đẩy job vào queue phải nằm **sau** khi transaction
   * commit — vừa để không giữ lock qua một lượt gọi mạng, vừa để không bao giờ enqueue một job
   * trỏ tới bản ghi cuối cùng bị rollback.
   */
  async consume<T>(
    userId: string,
    metric: UsageMetricKey,
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.client.$transaction(async (tx) => {
      const cfg = LIMITS[metric];
      // Nối tiền tố để hai metric của cùng một người không đụng nhau, và hai người không
      // đụng nhau. `hashtext` cho int4 — thừa đủ cho khoá lock.
      await this.usageCounter.lockQuota(userId, metric, tx);

      const used = await this.currentUsage(tx, userId, metric, cfg.window);
      if (env.QUOTAS_ENFORCED && used >= cfg.limit) throw ApiError.quota(cfg.limit, used, metric);

      const result = await work(tx);
      await this.record(tx, userId, metric, cfg.window);
      return result;
    });
  }

  /** Kiểm tra trước khi bắt đầu, không ghi nhận gì. Dùng cho màn hình xem trước / cảnh báo sớm. */
  async assertNotExceeded(userId: string, metric: UsageMetricKey): Promise<LimitConfig> {
    const cfg = LIMITS[metric];
    const used = await this.currentUsage(this.prisma.client, userId, metric, cfg.window);
    if (env.QUOTAS_ENFORCED && used >= cfg.limit) throw ApiError.quota(cfg.limit, used, metric);
    return cfg;
  }

  /** Ghi nhận một đơn vị đã dùng. Chỉ có tác dụng với metric kiểu `counter`. */
  private async record(
    db: Db,
    userId: string,
    metric: UsageMetricKey,
    window: LimitConfig['window'],
  ): Promise<void> {
    if (metric === 'COURSES_CREATED') return;
    await this.usageCounter.increment(userId, periodFor(window), metric, db);
  }

  private async currentUsage(
    db: Db,
    userId: string,
    metric: UsageMetricKey,
    window: LimitConfig['window'],
  ): Promise<number> {
    if (metric === 'COURSES_CREATED') return this.usageCounter.countOwnedCourses(userId, db);
    const row = await this.usageCounter.findValue(userId, periodFor(window), metric, db);
    return row?.value ?? 0;
  }
}

export function currentPeriod(date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Khoá kỳ của bộ đếm: `YYYY-MM-DD` (UTC) cho window `day`, còn lại theo tháng như cũ. */
export function periodFor(window: LimitConfig['window'], date = new Date()): string {
  return window === 'day' ? date.toISOString().slice(0, 10) : currentPeriod(date);
}
