import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { CourseCover } from '@/components/course-cover';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  ErrorState,
  LoadingState,
  ProgressRing,
  Screen,
  SectionTitle,
  Skeleton,
  Txt,
} from '@/components/ui';
import { HistoryList } from '@/features/learning/components/history-list';
import { StreakGoal } from '@/features/me/me-card';
import { WeeklyActivityCard } from '@/features/learning/components/weekly-activity-card';
import { useProgressCourses, useProgressHistoryPages } from '@/features/learning/learning-api';
import { errorDetail, errorText } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { radius, space } from '@/theme/tokens';

const PAGE_SIZE = 10;
const PREVIEW = 5;

/** Tab Tiến độ: chuỗi + mục tiêu, tiến độ theo khoá, lịch sử làm bài. */
export default function ProgressScreen() {
  const courses = useProgressCourses();
  const history = useProgressHistoryPages(PAGE_SIZE);
  const items = history.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Screen topInset onRefresh={() => Promise.all([courses.refetch(), history.refetch()])}>
      <PageHeader title="Tiến độ" />
      <StreakGoal />
      {items.length > 0 && <WeeklyActivityCard items={items} />}

      <View>
        <SectionTitle title="Theo khoá học" />
        {courses.isLoading && <LoadingState rows={2} height={84} label="Đang tải tiến trình" />}
        {courses.isError && (
          <ErrorState
            title="Không tải được tiến trình"
            description={errorText(courses.error, 'Vui lòng thử lại.')}
            detail={errorDetail(courses.error)}
            onRetry={() => void courses.refetch()}
          />
        )}
        {courses.data && courses.data.courses.length === 0 && (
          <EmptyState
            title="Chưa có khoá học nào để theo dõi"
            description="Tiến trình sẽ xuất hiện ở đây khi bạn bắt đầu học một khoá."
          />
        )}
        {courses.data && courses.data.courses.length > 0 && (
          <View style={{ gap: space.md }}>
            {courses.data.courses.map((c) => (
              <Card
                key={c.courseId}
                style={styles.courseCard}
                onPress={() => router.push(routes.course(c.courseId))}
                accessibilityLabel={`${c.courseTitle}, ${c.completed} trên ${c.total} bài, ${c.percent} phần trăm`}
              >
                <CourseCover
                  id={c.courseId}
                  title={c.courseTitle}
                  style={{ width: 52, height: 52, borderRadius: radius.control }}
                  initialSize={22}
                />
                <View style={{ flex: 1, gap: 4 }}>
                  <Txt variant="smallStrong" numberOfLines={3}>
                    {c.courseTitle}
                  </Txt>
                  <Txt variant="caption" tone="subtle">
                    {c.completed}/{c.total} bài đã hoàn thành
                  </Txt>
                  {c.percent === 100 && <Badge label="Hoàn tất" icon="check" />}
                </View>
                <ProgressRing
                  value={c.completed}
                  max={Math.max(c.total, 1)}
                  label={`${c.percent}%`}
                >
                  <Txt variant="caption" style={{ fontVariant: ['tabular-nums'] }}>
                    {Math.round(c.percent)}%
                  </Txt>
                </ProgressRing>
              </Card>
            ))}
          </View>
        )}
      </View>

      <View>
        <SectionTitle
          title="Lịch sử làm bài"
          description="Chạm vào một lần làm bài để mở lại bài học đó."
        />
        {history.isLoading && <Skeleton height={240} />}
        {history.isError && (
          <ErrorState
            title="Không tải được lịch sử"
            description={errorText(history.error, 'Vui lòng thử lại.')}
            detail={errorDetail(history.error)}
            onRetry={() => void history.refetch()}
          />
        )}
        {history.data && items.length === 0 && (
          <EmptyState
            compact
            title="Chưa có lần làm bài nào"
            description="Làm bài tập ở cuối mỗi bài học, kết quả sẽ hiện ở đây."
          />
        )}
        {items.length > 0 && (
          <>
            <HistoryList items={items.slice(0, PREVIEW)} />
            {(items.length > PREVIEW || history.hasNextPage) && (
              <Button
                label="Xem tất cả"
                variant="secondary"
                onPress={() => router.push(routes.history)}
                style={{ marginTop: space.lg, alignSelf: 'center' }}
              />
            )}
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  courseCard: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
