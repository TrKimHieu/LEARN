'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { useDecks, useReviewQueue } from '@/features/flashcards/flashcards-api';
import { useLessons, useProgressCourses, useProgressOverview } from '@/features/learning/learning-api';
import { errorDetail, errorText } from '@/lib/api-client';
import { CourseBanner } from './course-banner';
import { buildPath } from './learning-path';
import { NextUnit } from './next-unit';
import { PathView } from './path-view';
import { QuestList } from './quest-list';
import { rankCourse } from './today-plan';
import { readStorage, writeStorage } from './use-today-plan';

const COURSE_KEY = 'learn.home.course';

/** Màn Học (spec 2026-12-08 mục 1): thẻ khóa dính + lộ trình bài. Nhiệm vụ ngày ở cột phải. */
export function TodayView() {
  const router = useRouter();
  const overview = useProgressOverview();
  const courses = useProgressCourses();
  const [picked, setPicked] = useState<string | null>(() => readStorage(COURSE_KEY));

  const list = courses.data?.courses ?? [];
  const course =
    list.find((c) => c.courseId === picked) ?? [...list].sort((a, b) => rankCourse(a) - rankCourse(b))[0];

  const failed = overview.isError ? overview : courses.isError ? courses : null;
  if (failed) {
    return (
      <ErrorState
        title="Không tải được màn Học"
        description={errorText(failed.error, 'Vui lòng thử lại.')}
        detail={errorDetail(failed.error)}
        onRetry={() => {
          void overview.refetch();
          void courses.refetch();
        }}
      />
    );
  }

  if (overview.data?.courseCount === 0 || (courses.data && !course)) {
    return (
      <EmptyState
        title="Chưa có khóa học nào"
        description="Tạo khóa học đầu tiên và tải tài liệu lên. AI sẽ sinh bài học và bài tập từ chính nội dung đó."
        mascot="listening"
        action={{ label: 'Tạo khóa học đầu tiên', onClick: () => router.push('/courses/new') }}
      />
    );
  }

  if (!course) return <Loading />;

  return (
    <div className="mx-auto max-w-2xl">
      <CoursePath
        key={course.courseId}
        courses={list}
        course={course}
        onSelect={(id) => {
          setPicked(id);
          writeStorage(COURSE_KEY, id);
        }}
      />
    </div>
  );
}

function Loading() {
  return (
    <div aria-busy="true" aria-live="polite" className="mx-auto max-w-2xl space-y-4">
      <span className="sr-only">Đang tải màn Học</span>
      <Skeleton className="h-20 rounded-card" />
      <Skeleton className="h-64 rounded-card" />
    </div>
  );
}

function CoursePath({
  courses,
  course,
  onSelect,
}: {
  courses: Parameters<typeof CourseBanner>[0]['courses'];
  course: Parameters<typeof CourseBanner>[0]['course'];
  onSelect: (courseId: string) => void;
}) {
  const lessons = useLessons(course.courseId);
  const queue = useReviewQueue();
  const decks = useDecks();

  const { nodes, index, total } = useMemo(() => {
    const ls = lessons.data?.lessons ?? [];
    const deckCourse = new Map((decks.data?.decks ?? []).map((d) => [d.id, d.courseId]));
    const wrong: Record<string, number> = {};
    let due = 0;
    for (const item of queue.data?.items ?? []) {
      if (item.kind === 'question') {
        if (item.courseId !== course.courseId) continue;
        wrong[item.lessonId] = (wrong[item.lessonId] ?? 0) + 1;
        due += 1;
      } else if (deckCourse.get(item.deckId) === course.courseId) due += 1;
    }
    const path = buildPath(
      ls.map((l) => ({ id: l.id, title: l.title, completed: l.progressStatus === 'COMPLETED' })),
      wrong,
      due,
    );
    const done = ls.filter((l) => l.progressStatus === 'COMPLETED').length;
    return { nodes: path, index: Math.min(done + 1, ls.length), total: ls.length };
  }, [lessons.data, queue.data, decks.data, course.courseId]);

  return (
    <>
      <CourseBanner courses={courses} course={course} index={index} total={total} onSelect={onSelect} />
      <div className="mt-2 xl:hidden">
        <QuestList />
      </div>
      {lessons.isPending ? (
        <Skeleton className="mt-6 h-64 rounded-card" />
      ) : total === 0 ? (
        <p className="mt-8 text-center text-sm text-fg-subtle">
          Khóa này chưa có bài học. Mở <a className="font-semibold text-brand underline" href={`/courses/${course.courseId}#tai-lieu`}>Tài liệu</a> để sinh bài.
        </p>
      ) : (
        <>
          <PathView courseId={course.courseId} nodes={nodes} />
          <NextUnit courseId={course.courseId} />
        </>
      )}
    </>
  );
}
