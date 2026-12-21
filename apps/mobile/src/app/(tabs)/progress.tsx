import { router } from 'expo-router';
import { View } from 'react-native';
import {
  Button,
  EmptyState,
  ErrorState,
  Screen,
  SectionTitle,
  Skeleton,
} from '@/components/ui';
import { HistoryList } from '@/features/learning/components/history-list';
import { StreakGoal } from '@/features/me/me-card';
import { WeeklyActivityCard } from '@/features/learning/components/weekly-activity-card';
import { useProgressHistoryPages } from '@/features/learning/learning-api';
import { errorDetail, errorText } from '@/lib/api-client';
import { routes } from '@/lib/routes';
import { space } from '@/theme/tokens';

const PAGE_SIZE = 10;
const PREVIEW = 5;

/** Tab Tiến độ: chuỗi + mục tiêu, hoạt động tuần, lịch sử làm bài. Tiến độ theo khoá ở tab Khoá. */
export default function ProgressScreen() {
  const history = useProgressHistoryPages(PAGE_SIZE);
  const items = history.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Screen topInset onRefresh={() => history.refetch()}>
      <StreakGoal />
      {items.length > 0 && <WeeklyActivityCard items={items} />}

      <View>
        <SectionTitle
          title="Lịch sử làm bài"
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
