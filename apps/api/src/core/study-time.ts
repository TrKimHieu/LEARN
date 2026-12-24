import type { Prisma } from '@learn/db';
import { localDayKey } from './day-key';

/** shortcut: lượt ôn thẻ không lưu thời lượng nên ước 8 giây mỗi lượt; đo thật khi API nhận durationMs. */
const REVIEW_ESTIMATE_MS = 8_000;

type Db = Pick<
  Prisma.TransactionClient,
  'submission' | 'cardReview' | 'flashcardReview' | 'readingSession'
>;

export interface StudyDay {
  minutes: number;
  /** Lượt ôn thẻ và câu hỏi. */
  reviews: number;
}

/**
 * Phút học theo ngày địa phương từ `since`: thời lượng đọc bài và nộp bài cộng ước lượng cho lượt
 * ôn thẻ, làm tròn lên để có học là thấy ít nhất 1 phút.
 */
export async function studyByDay(
  db: Db,
  userId: string,
  since: Date,
  timeZone: string,
): Promise<Map<string, StudyDay>> {
  const reviewed = {
    where: { userId, reviewedAt: { gte: since } },
    select: { reviewedAt: true },
  };
  const [subs, cards, flashcards, readings] = await Promise.all([
    db.submission.findMany({
      where: { userId, createdAt: { gte: since }, durationMs: { not: null } },
      select: { createdAt: true, durationMs: true },
    }),
    db.cardReview.findMany(reviewed),
    db.flashcardReview.findMany(reviewed),
    db.readingSession.findMany({
      where: { userId, readAt: { gte: since } },
      select: { readAt: true, durationMs: true },
    }),
  ]);
  const totals = new Map<string, { ms: number; reviews: number }>();
  const add = (at: Date, ms: number, reviews: number) => {
    const day = localDayKey(at, timeZone);
    const t = totals.get(day) ?? { ms: 0, reviews: 0 };
    totals.set(day, { ms: t.ms + ms, reviews: t.reviews + reviews });
  };
  for (const s of subs) add(s.createdAt, s.durationMs ?? 0, 0);
  for (const r of readings) add(r.readAt, r.durationMs, 0);
  for (const r of [...cards, ...flashcards]) add(r.reviewedAt, REVIEW_ESTIMATE_MS, 1);
  return new Map(
    [...totals].map(([day, t]) => [day, { minutes: Math.ceil(t.ms / 60_000), reviews: t.reviews }]),
  );
}
