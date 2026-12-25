import { useState } from 'react';
import { EmptyState, ErrorState, InlineError, LoadingState } from '@/components/ui';
import { errorText } from '@/lib/api-client';
import { space } from '@/theme/tokens';
import { useLessons, useReorderLessons } from '../learning-api';
import { useCoursePath } from '../path/path-api';
import { LessonPath } from './lesson-path';
import { tr } from '@/i18n';

/** Lộ trình bài học của khoá, kèm đổi thứ tự bằng mũi tên. */
export function CourseLessons({
  courseId,
  hasExtractedDoc,
  canEdit = true,
  sorting = false,
  onOpenDocuments,
}: {
  courseId: string;
  hasExtractedDoc: boolean;
  /** Người được chia sẻ chỉ học: không đổi thứ tự bài. */
  canEdit?: boolean;
  /** Đang sắp xếp: mới hiện mũi tên đổi thứ tự. */
  sorting?: boolean;
  onOpenDocuments?: () => void;
}) {
  const lessons = useLessons(courseId);
  const reorder = useReorderLessons(courseId);
  const [reorderError, setReorderError] = useState<unknown>(null);
  const list = lessons.data?.lessons ?? [];
  const units = useCoursePath(courseId).data?.units ?? [];
  // Một chương thì không cần tên chương; đang sắp xếp thì thứ tự đổi liên tục.
  const headings =
    units.length > 1 && !sorting
      ? new Map(units.flatMap((u) => (u.lessons[0] ? [[u.lessons[0].id, u.title] as const] : [])))
      : undefined;

  async function moveLesson(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= list.length) return;
    const reordered = [...list];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved!);
    setReorderError(null);
    try {
      await reorder.mutateAsync(reordered.map((l) => l.id));
    } catch (err) {
      setReorderError(err);
    }
  }

  return (
    <>
      {Boolean(reorderError) && (
        <InlineError style={{ marginBottom: space.md }}>
          {errorText(reorderError, tr('Không sắp xếp lại được, vui lòng thử lại.'))}
        </InlineError>
      )}
      {lessons.isLoading && <LoadingState rows={3} height={64} label={tr('Đang tải bài học')} />}
      {!lessons.data && !lessons.isLoading && (
        <ErrorState
          title={tr('Không tải được bài học')}
          description={errorText(lessons.error, tr('Vui lòng thử lại.'))}
          onRetry={() => void lessons.refetch()}
        />
      )}
      {lessons.data && list.length === 0 && (
        <EmptyState
          title={tr('Chưa có bài học nào')}
          action={
            canEdit && onOpenDocuments
              ? {
                  label: hasExtractedDoc ? tr('Tạo bài học') : tr('Thêm tài liệu'),
                  onPress: onOpenDocuments,
                }
              : undefined
          }
        />
      )}
      {list.length > 0 && (
        <LessonPath
          lessons={list}
          courseId={courseId}
          headings={headings}
          onMove={canEdit && sorting ? (i, d) => void moveLesson(i, d) : undefined}
          reordering={reorder.isPending}
        />
      )}
    </>
  );
}
