'use client';

import { ButtonLink, Card, Icon, ProgressBar, Skeleton, cn, type IconName } from '@/components/ui';
import { useDueCount } from '@/features/flashcards/flashcards-api';
import { useProgressHistory, useProgressOverview } from '@/features/learning/learning-api';
import { todayKey } from '@/lib/today-store';
import { buildQuests, type QuestId } from './daily-quests';

// Cùng khóa truy vấn với màn Học (`useTodayPlan`) để dùng chung cache.
const HISTORY_LIMIT = 20;
const ICON: Record<QuestId, IconName> = { review: 'layers', lesson: 'book', xp: 'sparkles' };

/** Chỉ số + nhiệm vụ hằng ngày (spec 2026-12-08 mục 2). Dùng ở cột phải và màn Học trên điện thoại. */
export function QuestList() {
  const overview = useProgressOverview();
  const due = useDueCount();
  const history = useProgressHistory(HISTORY_LIMIT);

  if (overview.isError) return null;
  if (!overview.data) return <Skeleton aria-hidden className="h-48 rounded-card" />;

  const { activeStreak, xpToday, dailyXpCap } = overview.data;
  const quests = buildQuests({
    dueCount: due.data ?? 0,
    history: history.data?.items ?? [],
    xpToday,
    today: todayKey(),
  });
  const allDone = quests.every((q) => q.done);

  return (
    <Card padded={false}>
      <p className="flex items-center gap-3 border-b border-line px-4 py-3 text-sm font-semibold tabular-nums text-fg">
        <span>🔥 {activeStreak} ngày</span>
        {xpToday !== undefined && (
          <span className="text-fg-subtle">
            · {xpToday}/{dailyXpCap ?? 100} XP
          </span>
        )}
      </p>
      <h2 className="px-4 pt-3 text-sm font-semibold text-fg">Việc hôm nay</h2>
      <ul className="space-y-4 px-4 pb-4 pt-3">
        {quests.map((q) => (
          <li key={q.id} className="flex items-center gap-3">
            <Icon
              name={q.done ? 'circle-check' : ICON[q.id]}
              size={22}
              filled={q.done}
              className={cn('shrink-0', q.done ? 'text-ok' : 'text-fg-muted')}
            />
            <div className="min-w-0 flex-1">
              <p className={cn('text-sm font-medium', q.done ? 'text-fg-subtle' : 'text-fg')}>
                {q.title}
                {q.done && <span className="sr-only">, đã xong</span>}
              </p>
              <div className="mt-1.5 flex items-center gap-2">
                <ProgressBar
                  value={q.value}
                  max={q.target}
                  size="sm"
                  tone={q.done ? 'success' : 'sky'}
                  label={`${q.title}: ${q.value} trên ${q.target}`}
                  className="flex-1"
                />
                <span className="text-xs tabular-nums text-fg-subtle">
                  {q.value} / {q.target}
                </span>
              </div>
            </div>
            {q.href && (
              <ButtonLink href={q.href} size="sm">
                Ôn
              </ButtonLink>
            )}
          </li>
        ))}
      </ul>
      {allDone && <p className="border-t border-line px-4 py-3 text-sm text-fg-subtle">Xong việc hôm nay.</p>}
    </Card>
  );
}
