import { previousDayKey } from '../day-key';

/** Đóng băng chuỗi (spec §4 4.1). ⚙ Ngưỡng chỉnh lại sau khi đo. */
export const MAX_FREEZES = 2;
/** Mỗi ngần này ngày liên tiếp được +1 freeze. */
export const FREEZE_EVERY_DAYS = 7;

export interface StreakInput {
  /** Ngày có học (YYYY-MM-DD, giờ địa phương). */
  studied: ReadonlySet<string>;
  /** Ngày đã lấp bằng freeze trước đây — tính như có học. */
  frozen: ReadonlySet<string>;
  freezes: number;
  /** Ngày mốc 7 ngày đã thưởng gần nhất — chống thưởng trùng. */
  lastAwardDay: string | null;
  today: string;
}

export interface StreakResult {
  streak: number;
  /** Ngày vừa lấp lần này (cần ghi thêm vào `freezeUsedDays`). */
  newlyFrozen: string[];
  freezes: number;
  lastAwardDay: string | null;
}

/**
 * Chuỗi tính tới hôm nay (hôm nay chưa học thì tới hôm qua). Gặp lỗ phía trước hôm nay mà còn đủ
 * freeze để lấp trọn và trước lỗ có ngày học thì tự lấp; lỗ dài hơn số freeze thì chuỗi đứt ở đó.
 */
export function computeStreak(input: StreakInput): StreakResult {
  const newlyFrozen: string[] = [];
  const has = (d: string) => input.studied.has(d) || input.frozen.has(d) || newlyFrozen.includes(d);
  let freezes = input.freezes;
  const counted: string[] = [];

  let cursor = has(input.today) ? input.today : previousDayKey(input.today);
  for (;;) {
    if (has(cursor)) {
      counted.push(cursor);
      cursor = previousDayKey(cursor);
      continue;
    }
    // Lỗ: đếm ngày trống liền nhau, tối đa `freezes`; chỉ lấp khi sau lỗ (về trước) có ngày học.
    const gap: string[] = [];
    let probe = cursor;
    // Freeze chỉ vá ngày SAU lúc nhận nó — freeze mới không được hồi sinh chuỗi đã đứt từ trước.
    const heldSince = input.lastAwardDay;
    while (gap.length < freezes && !has(probe) && (heldSince === null || probe > heldSince)) {
      gap.push(probe);
      probe = previousDayKey(probe);
    }
    if (gap.length === 0 || !has(probe)) break;
    newlyFrozen.push(...gap);
    // Ngày đã lấp tính như có học: vòng lặp quay lại đếm chúng.
    freezes -= gap.length;
  }

  const streak = counted.length;
  let lastAwardDay = input.lastAwardDay;
  if (streak >= FREEZE_EVERY_DAYS) {
    // counted giảm dần theo ngày; mốc gần nhất là ngày thứ 7k kể từ đầu chuỗi.
    const milestone = counted[streak - FREEZE_EVERY_DAYS * Math.floor(streak / FREEZE_EVERY_DAYS)]!;
    if (lastAwardDay === null || lastAwardDay < milestone) {
      freezes = Math.min(MAX_FREEZES, freezes + 1);
      lastAwardDay = milestone;
    }
  }
  return { streak, newlyFrozen, freezes, lastAwardDay };
}
