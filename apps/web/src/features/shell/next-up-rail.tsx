'use client';

import { ButtonLink, Card, ProgressBar, Skeleton } from '@/components/ui';
import { isDone } from '@/features/home/today-plan';
import { TaskRow } from '@/features/home/today-view';
import { useTodayPlan } from '@/features/home/use-today-plan';

const MAX_ROWS = 3;

/**
 * Cột phải "Việc tiếp theo" (docs/adr/0002): bản gọn của màn Học, hiện ở mọi màn khác từ `xl`.
 * Cùng `useTodayPlan` nên chung cache React Query với màn Học. Lỗi thì ẩn, không làm vỡ trang.
 */
export function NextUpRail() {
  const { gate, plan, liveDue, overview } = useTodayPlan();

  if (gate === 'error') return null;
  if (!plan || !overview.data) {
    return (
      <div aria-hidden className="space-y-4">
        <Skeleton className="h-24 rounded-card" />
        <Skeleton className="h-40 rounded-card" />
      </div>
    );
  }

  const streak = overview.data.activeStreak;
  const total = plan.tasks.length;
  const doneCount = plan.tasks.filter((t) => isDone(plan, t, liveDue)).length;
  const pending = plan.tasks.filter((t) => !isDone(plan, t, liveDue)).slice(0, MAX_ROWS);

  return (
    <div className="space-y-4">
      {liveDue > 0 && (
        <Card className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-fg">
              <span className="tabular-nums">{liveDue}</span> thẻ đến hạn
            </p>
            {streak > 0 && <p className="mt-0.5 text-xs text-fg-subtle">🔥 {streak} ngày liền</p>}
          </div>
          <ButtonLink href="/review" size="sm">
            Ôn ngay
          </ButtonLink>
        </Card>
      )}

      <Card padded={false}>
        <div className="flex items-baseline justify-between gap-2 px-4 pt-4">
          <h2 className="text-sm font-semibold text-fg">Việc hôm nay</h2>
          <ButtonLink href="/dashboard" variant="link" size="sm">
            Xem tất cả
          </ButtonLink>
        </div>
        {total > 0 ? (
          <>
            <div className="px-4 pb-2 pt-3">
              <ProgressBar value={doneCount} max={total} size="sm" label={`Đã xong ${doneCount} trên ${total} việc`} />
              <p className="mt-1 text-right text-xs tabular-nums text-fg-subtle">
                {doneCount} / {total}
              </p>
            </div>
            {pending.length > 0 ? (
              <ul className="divide-y divide-line border-t border-line">
                {pending.map((task) => (
                  <li key={task.id}>
                    <TaskRow task={task} done={false} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 pb-4 text-sm text-fg-subtle">Xong hết việc hôm nay.</p>
            )}
          </>
        ) : (
          <p className="px-4 pb-4 pt-2 text-sm text-fg-subtle">Chưa có việc nào hôm nay.</p>
        )}
        {liveDue === 0 && streak > 0 && (
          <p className="border-t border-line px-4 py-3 text-xs text-fg-subtle">🔥 {streak} ngày liền</p>
        )}
      </Card>
    </div>
  );
}
