import { View } from 'react-native';
import type { CourseDetail, LessonSummary } from '@/contracts';
import { Button, ProgressBar, Txt } from '@/components/ui';
import { routes } from '@/lib/routes';
import { space } from '@/theme/tokens';
import { router } from 'expo-router';
import { tr } from '@/i18n';

/**
 * Đầu trang khoá học: tiến độ, và nút học tiếp khi có `resume` (đang học dở → chưa bắt đầu → bài
 * đầu để xem lại). Header của màn cắt tên dài nên ghi lại đầy đủ ở đây.
 */
export function CourseHeader({
  course,
  lessonCount,
  completedCount,
  resume,
}: {
  course: CourseDetail;
  lessonCount: number;
  completedCount: number;
  resume?: Pick<LessonSummary, 'id' | 'title' | 'progressStatus'>;
}) {
  const allDone = completedCount === lessonCount && lessonCount > 0;
  const resumeLabel = allDone
    ? tr('Xem lại')
    : resume?.progressStatus === 'NOT_STARTED' && completedCount === 0
      ? tr('Bắt đầu học')
      : tr('Tiếp tục học');

  return (
    <View style={{ gap: space.sm }}>
      <Txt variant="title" accessibilityRole="header">
        {course.title}
      </Txt>
      <Txt variant="smallStrong" style={{ fontVariant: ['tabular-nums'] }}>
        {lessonCount > 0 ? tr('{0}/{1} bài', completedCount, lessonCount) : tr('Chưa có bài học')}
      </Txt>
      {lessonCount > 0 && (
        <ProgressBar
          value={completedCount}
          max={lessonCount}
          height={4}
          label={tr('Đã hoàn thành {0} trên {1} bài', completedCount, lessonCount)}
        />
      )}
      {resume && (
        <View style={{ gap: space.sm, marginTop: space.xs }}>
          <Button
            label={resumeLabel}
            iconRight="arrow-right"
            fullWidth
            onPress={() => router.push(routes.lesson(course.id, resume.id))}
          />
          <Txt variant="small" tone="subtle" numberOfLines={1}>
            {allDone ? tr('Mở lại') : tr('Tiếp theo:')}{' '}
            <Txt variant="smallStrong">{resume.title}</Txt>
          </Txt>
        </View>
      )}
    </View>
  );
}
