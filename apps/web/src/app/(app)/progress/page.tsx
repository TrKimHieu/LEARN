'use client';

import Link from 'next/link';
import { Card, ErrorState, Skeleton } from '@/components/ui';
import { useDueCount } from '@/features/flashcards/flashcards-api';
import { buildQuests } from '@/features/home/daily-quests';
import { useProgressHistory, useProgressOverview } from '@/features/learning/learning-api';
import { relativeTime } from '@/lib/format';
import { todayKey } from '@/lib/today-store';
import { usePageTitle } from '@/lib/use-page-title';

// Cùng khóa truy vấn với `QuestList` để số "Việc hôm nay" khớp màn Học.
const HISTORY_LIMIT = 20;
const RECENT = 8;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <dt className="text-sm text-fg-subtle">{label}</dt>
      <dd className="mt-1 text-xl font-bold tabular-nums">{value}</dd>
    </Card>
  );
}

export default function ProgressPage() {
  usePageTitle('Tiến độ');
  const overview = useProgressOverview();
  const due = useDueCount();
  const history = useProgressHistory(HISTORY_LIMIT);
  const stats = overview.data;
  const items = history.data?.items ?? [];
  const quests = stats
    ? buildQuests({ dueCount: due.data ?? 0, history: items, xpToday: stats.xpToday, today: todayKey() })
    : [];
  const completed = quests.filter((q) => q.done).length;

  return (
    <div className="space-y-8">
      <h1 className="font-display text-2xl font-bold">Tiến độ học tập</h1>
      {overview.isError ? (
        <ErrorState title="Không tải được tiến độ" onRetry={() => void overview.refetch()} />
      ) : !stats ? (
        <div role="status">
          <span className="sr-only">Đang tải tiến độ…</span>
          <Skeleton className="h-24 rounded-card" />
        </div>
      ) : (
        <>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Stat label="Chuỗi học hiện tại" value={`${stats.activeStreak} ngày`} />
            <Stat label="XP hôm nay" value={`${stats.xpToday}/${stats.dailyXpCap}`} />
            <Stat
              label="Việc hôm nay"
              value={quests.length ? `${completed}/${quests.length} đã xong` : 'Chưa có việc'}
            />
            <Stat label="Bài đã hoàn thành" value={`${stats.completedLessons}/${stats.totalLessons}`} />
            <Stat
              label="Điểm trung bình"
              value={stats.averageScore === null ? '—' : `${Math.round(stats.averageScore)}`}
            />
            <Stat label="XP tuần này · tổng" value={`${stats.xpThisWeek} · ${stats.xpTotal}`} />
          </dl>

          <section aria-labelledby="recent-heading" className="space-y-3">
            <h2 id="recent-heading" className="text-lg font-semibold">
              Bài làm gần đây
            </h2>
            {items.length === 0 ? (
              <p className="text-sm text-fg-subtle">Chưa có bài nộp nào. Làm bài tập đầu tiên để thấy kết quả ở đây.</p>
            ) : (
              <Card padded={false}>
                <ul className="divide-y divide-line">
                  {items.slice(0, RECENT).map((h) => (
                    <li key={h.id}>
                      <Link
                        href={`/courses/${h.courseId}/lessons/${h.lessonId}/practice`}
                        className="flex items-center gap-3 px-4 py-3 hover:bg-muted focus-ring"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{h.lessonTitle}</span>
                          <span className="block truncate text-sm text-fg-subtle">
                            {h.courseTitle} · {relativeTime(h.createdAt)}
                          </span>
                        </span>
                        <span
                          className={`shrink-0 text-sm font-semibold tabular-nums ${h.passed ? 'text-ok' : 'text-fg-subtle'}`}
                        >
                          {h.score}/{h.maxScore}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </section>
        </>
      )}
    </div>
  );
}
