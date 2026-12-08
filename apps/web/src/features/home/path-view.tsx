'use client';

import Link from 'next/link';
import { Icon, UserText, cn } from '@/components/ui';
import type { PathNode, ReviewNode } from './learning-path';

const STEP_X = 48;

function nodeOffset(node: PathNode | ReviewNode): number {
  return node.kind === 'review' ? 0 : node.offset * STEP_X;
}

/** Lộ trình bài dạng zigzag có đường dẫn nối giữa các chặng (spec 2026-12-08 mục 1). */
export function PathView({
  courseId,
  nodes,
}: {
  courseId: string;
  nodes: ReadonlyArray<PathNode | ReviewNode>;
}) {
  return (
    <ol className="flex flex-col items-center py-6">
      {nodes.map((n, index) => {
        const prev = index > 0 ? nodes[index - 1] : undefined;
        const fromX = prev ? nodeOffset(prev) : 0;
        const toX = nodeOffset(n);
        const prevDone = prev?.kind === 'lesson' && prev.state === 'done';

        return (
          <li key={n.kind === 'review' ? 'review' : n.lessonId} className="flex flex-col items-center">
            {prev && (
              <svg
                aria-hidden="true"
                width="160"
                height="28"
                viewBox="-80 0 160 28"
                className="overflow-visible"
              >
                <path
                  d={`M ${fromX} 2 C ${fromX} 15, ${toX} 13, ${toX} 26`}
                  fill="none"
                  stroke={prevDone ? 'var(--brand)' : 'var(--line-strong)'}
                  strokeWidth="2.5"
                  strokeDasharray={prevDone ? undefined : '4 4'}
                  strokeLinecap="round"
                />
              </svg>
            )}

            {n.kind === 'review' ? (
              <Link
                href={`/review?course=${courseId}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-warn-line bg-warn-soft px-4 py-2 text-sm font-semibold text-fg hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <Icon name="layers" size={18} />
                Ôn {n.count} thẻ
              </Link>
            ) : (
              <div
                className="relative flex flex-col items-center"
                style={{ transform: `translateX(${toX}px)` }}
              >
                {n.state === 'current' && (
                  <span className="mb-2 rounded-lg border border-line bg-panel px-3 py-1 text-xs font-bold uppercase text-brand shadow-raised">
                    Học tiếp
                  </span>
                )}
                <Link
                  href={`/courses/${courseId}/lessons/${n.lessonId}`}
                  aria-label={`${n.title}${n.state === 'done' ? ', đã xong' : n.state === 'current' ? ', bài hiện tại' : ''}`}
                  title={n.wrongCount > 0 ? `${n.wrongCount} câu sai cần ôn` : n.title}
                  className={cn(
                    'relative grid size-16 place-items-center rounded-full border-b-4 transition-transform active:translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand',
                    n.state === 'todo'
                      ? 'border-line bg-muted text-fg-subtle'
                      : 'border-black/20 bg-brand text-white',
                    n.state === 'current' && 'ring-4 ring-brand-soft',
                  )}
                >
                  <Icon name={n.state === 'done' ? 'check' : 'book'} size={26} />
                  {n.wrongCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-0.5 -top-0.5 size-4 rounded-full border-2 border-panel bg-warn"
                    />
                  )}
                </Link>
                <span className="mt-1.5 line-clamp-2 max-w-52 text-center text-xs font-medium leading-snug text-fg-muted">
                  <UserText>{n.title}</UserText>
                </span>
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
