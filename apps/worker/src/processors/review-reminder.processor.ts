import { Injectable, Logger } from '@nestjs/common';
import { prisma, newId, type Prisma } from '@learn/db';
import type { ReviewDuePayload } from '@learn/contracts';
import { enqueuePush } from '../common/notify';

/** Giờ nhắc khi người dùng chưa chọn. */
export const REMINDER_HOUR = 19;
/** Người dùng chưa gửi múi giờ (app cũ) coi như ở Việt Nam — thị trường chính của app. */
export const DEFAULT_TIMEZONE = 'Asia/Ho_Chi_Minh';
const HOUR_MS = 3_600_000;

/** Giờ (0–23) và ngày YYYY-MM-DD của `at` theo múi giờ `tz`; múi giờ hỏng thì dùng mặc định. */
export function localClock(at: Date, tz: string | null): { hour: number; day: string } {
  let fmt: Intl.DateTimeFormat;
  try {
    fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz ?? DEFAULT_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    });
  } catch {
    return localClock(at, DEFAULT_TIMEZONE);
  }
  const p = Object.fromEntries(fmt.formatToParts(at).map((x) => [x.type, x.value]));
  return { hour: Number(p.hour), day: `${p.year}-${p.month}-${p.day}` };
}

export interface ReminderFacts {
  /** Số thẻ đến hạn (`dueAt <= now`) theo user. */
  dueCount: Map<string, number>;
  /** Thời điểm ôn (CardReview + FlashcardReview) trong ~1 ngày qua. */
  reviewedAt: Map<string, Date[]>;
  /** `payload.day` của các REVIEW_DUE đã gửi gần đây. */
  sentDays: Map<string, string[]>;
}

/**
 * Chọn user cần nhắc lúc `now`: đúng giờ đã chọn (mặc định 19h) theo giờ địa phương, còn thẻ đến hạn, hôm nay (địa phương) chưa ôn,
 * hôm nay chưa được nhắc. Hàm thuần để test không cần DB.
 */
export function pickReminders(
  now: Date,
  users: Array<{ id: string; timezone: string | null; hour?: number }>,
  facts: ReminderFacts,
): Array<{ userId: string; payload: ReviewDuePayload }> {
  const out: Array<{ userId: string; payload: ReviewDuePayload }> = [];
  for (const u of users) {
    const { hour, day } = localClock(now, u.timezone);
    if (hour !== (u.hour ?? REMINDER_HOUR)) continue;
    const dueCount = facts.dueCount.get(u.id) ?? 0;
    if (dueCount <= 0) continue;
    if ((facts.sentDays.get(u.id) ?? []).includes(day)) continue;
    const reviewed = (facts.reviewedAt.get(u.id) ?? []).some(
      (t) => localClock(t, u.timezone).day === day,
    );
    if (reviewed) continue;
    out.push({ userId: u.id, payload: { day, dueCount } });
  }
  return out;
}

function groupDates(rows: Array<{ userId: string; reviewedAt: Date }>, into: Map<string, Date[]>) {
  for (const r of rows) into.set(r.userId, [...(into.get(r.userId) ?? []), r.reviewedAt]);
}

/** Repeatable job mỗi giờ (xem `main.ts`): gửi push REVIEW_DUE, mỗi user tối đa 1 lần/ngày. */
@Injectable()
export class ReviewReminderProcessor {
  private readonly logger = new Logger(ReviewReminderProcessor.name);

  async process(now = new Date()): Promise<void> {
    const rows = await prisma.user.findMany({
      where: { reviewReminder: true, deletedAt: null, suspendedAt: null, pushTokens: { some: {} } },
      select: { id: true, timezone: true, prefs: { select: { reminderHour: true } } },
    });
    const all = rows.map((u) => ({
      id: u.id,
      timezone: u.timezone,
      hour: u.prefs?.reminderHour ?? REMINDER_HOUR,
    }));
    // Lọc giờ trước để chỉ truy vấn thẻ/lượt ôn của nhóm nhỏ đang tới giờ nhắc.
    const users = all.filter((u) => localClock(now, u.timezone).hour === u.hour);
    if (users.length === 0) return;
    const ids = users.map((u) => u.id);
    const since = new Date(now.getTime() - 26 * HOUR_MS);

    const [due, cardReviews, flashReviews, sent] = await Promise.all([
      prisma.flashcard.groupBy({
        by: ['userId'],
        where: { userId: { in: ids }, dueAt: { lte: now }, deck: { deletedAt: null } },
        _count: { _all: true },
      }),
      prisma.cardReview.findMany({
        where: { userId: { in: ids }, reviewedAt: { gte: since } },
        select: { userId: true, reviewedAt: true },
      }),
      prisma.flashcardReview.findMany({
        where: { userId: { in: ids }, reviewedAt: { gte: since } },
        select: { userId: true, reviewedAt: true },
      }),
      prisma.notification.findMany({
        where: { userId: { in: ids }, type: 'REVIEW_DUE', createdAt: { gte: since } },
        select: { userId: true, payload: true },
      }),
    ]);

    const reviewedAt = new Map<string, Date[]>();
    groupDates(cardReviews, reviewedAt);
    groupDates(flashReviews, reviewedAt);
    const sentDays = new Map<string, string[]>();
    for (const n of sent) {
      const day = (n.payload as Partial<ReviewDuePayload> | null)?.day;
      if (day) sentDays.set(n.userId, [...(sentDays.get(n.userId) ?? []), day]);
    }
    const picked = pickReminders(now, users, {
      dueCount: new Map(due.map((d) => [d.userId, d._count._all])),
      reviewedAt,
      sentDays,
    });
    if (picked.length === 0) return;

    const notifications = picked.map((p) => ({
      id: newId(),
      userId: p.userId,
      type: 'REVIEW_DUE' as const,
      payload: p.payload as Prisma.InputJsonValue,
    }));
    await prisma.notification.createMany({ data: notifications });
    await enqueuePush(notifications.map((r) => r.id));
    this.logger.log(`Nhắc ôn: ${notifications.length} người dùng.`);
  }
}
