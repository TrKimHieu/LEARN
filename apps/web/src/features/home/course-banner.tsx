'use client';

import { ButtonLink, UserText } from '@/components/ui';
import type { ProgressCourse } from '@learn/contracts';

/** Thẻ khóa dính đầu màn Học (spec 2026-12-08 mục 1). */
export function CourseBanner({
  courses,
  course,
  index,
  total,
  onSelect,
}: {
  courses: readonly ProgressCourse[];
  course: ProgressCourse;
  /** Thứ tự bài hiện tại, tính từ 1. */
  index: number;
  total: number;
  onSelect: (courseId: string) => void;
}) {
  return (
    <div className="sticky top-0 z-20 -mx-1 bg-app px-1 pb-3 pt-1 md:pt-4">
      <div className="flex items-center gap-3 rounded-card bg-brand px-4 py-3 text-white shadow-raised">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide opacity-80 tabular-nums">
            {total > 0 ? `Bài ${index} / ${total}` : 'Chưa có bài học'}
          </p>
          {courses.length > 1 ? (
            <select
              aria-label="Chọn khóa học"
              value={course.courseId}
              onChange={(e) => onSelect(e.target.value)}
              className="mt-0.5 w-full max-w-full truncate rounded-md bg-transparent font-display text-lg font-bold outline-none focus-visible:ring-2 focus-visible:ring-white [&>option]:bg-panel [&>option]:text-fg"
            >
              {courses.map((c) => (
                <option key={c.courseId} value={c.courseId}>
                  {c.courseTitle}
                </option>
              ))}
            </select>
          ) : (
            <h2 className="mt-0.5 truncate font-display text-lg font-bold">
              <UserText>{course.courseTitle}</UserText>
            </h2>
          )}
        </div>
        <ButtonLink href={`/courses/${course.courseId}#tai-lieu`} size="sm" variant="secondary">
          Tài liệu
        </ButtonLink>
      </div>
    </div>
  );
}
