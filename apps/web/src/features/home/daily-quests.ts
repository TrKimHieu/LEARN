import type { HistoryItem } from '@learn/contracts';
import { todayKey } from '../../lib/today-store';

export type QuestId = 'review' | 'lesson' | 'xp';
export interface Quest {
  id: QuestId;
  title: string;
  value: number;
  target: number;
  done: boolean;
  href: string | null;
}

export const QUEST_XP_TARGET = 50;
/** % của `maxScore`, bằng mức qua bài. */
export const QUEST_PASS_SCORE = 70;

/**
 * Nhiệm vụ hằng ngày (spec 2026-12-08 mục 2), tính từ dữ liệu sống mỗi lần render:
 * không chốt theo ngày, nên bài hay thẻ mới hiện ngay.
 */
export function buildQuests(i: {
  dueCount: number;
  history: HistoryItem[];
  xpToday: number | undefined;
  today: string;
}): Quest[] {
  const reviewDone = i.dueCount === 0;
  const passedToday = i.history.some(
    (h) =>
      todayKey(new Date(h.createdAt)) === i.today &&
      h.maxScore > 0 &&
      (h.score / h.maxScore) * 100 >= QUEST_PASS_SCORE,
  );
  const quests: Quest[] = [
    {
      id: 'review',
      title: 'Ôn hết thẻ đến hạn',
      value: reviewDone ? 1 : 0,
      target: 1,
      done: reviewDone,
      href: reviewDone ? null : '/review',
    },
    {
      id: 'lesson',
      title: `Hoàn thành 1 bài với điểm ≥ ${QUEST_PASS_SCORE}`,
      value: passedToday ? 1 : 0,
      target: 1,
      done: passedToday,
      href: null,
    },
  ];
  // Máy chủ cũ (trước contracts 1.9.0) không trả XP.
  if (i.xpToday !== undefined) {
    const value = Math.min(i.xpToday, QUEST_XP_TARGET);
    quests.push({
      id: 'xp',
      title: `Đạt ${QUEST_XP_TARGET} XP`,
      value,
      target: QUEST_XP_TARGET,
      done: value >= QUEST_XP_TARGET,
      href: null,
    });
  }
  return quests;
}
