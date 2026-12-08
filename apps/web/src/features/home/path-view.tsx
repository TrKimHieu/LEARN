'use client';

import Link from 'next/link';
import { Icon, cn } from '@/components/ui';
import type { PathNode, ReviewNode } from './learning-path';

/** Lộ trình bài dạng zigzag (spec 2026-12-08 mục 1). */
export function PathView({
  courseId,
  nodes,
}: {
  courseId: string;
  nodes: ReadonlyArray<PathNode | ReviewNode>;
}) {
  return (
    <ol className="flex flex-col items-center gap-6 py-6">
      {nodes.map((n) =>
        n.kind === 'review' ? (
          <li key="review">
            <Link
              href={`/review?course=${courseId}`}
              className="inline-flex items-center gap-2 rounded-full border-2 border-warn-line bg-warn-soft px-4 py-2 text-sm font-semibold text-fg hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <Icon name="layers" size={18} />
              Ôn {n.count} thẻ
            </Link>
          </li>
        ) : (
          <li
            key={n.lessonId}
            className="relative flex flex-col items-center"
            style={{ transform: `translateX(${n.offset * 48}px)` }}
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
                <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 size-4 rounded-full border-2 border-panel bg-warn" />
              )}
            </Link>
            <span className="mt-1.5 max-w-40 truncate text-center text-xs font-medium text-fg-muted">{n.title}</span>
          </li>
        ),
      )}
    </ol>
  );
}
