import { Button, EmptyState, ErrorState, Screen, Skeleton } from '@/components/ui';
import { HistoryList } from '@/features/learning/components/history-list';
import { useProgressHistoryPages } from '@/features/learning/learning-api';
import { errorDetail, errorText } from '@/lib/api-client';
import { space } from '@/theme/tokens';

const PAGE_SIZE = 10;

export default function HistoryScreen() {
  const history = useProgressHistoryPages(PAGE_SIZE);
  const items = history.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Screen onRefresh={() => history.refetch()}>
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
      {items.length > 0 && <HistoryList items={items} />}
      {history.hasNextPage && (
        <Button
          label="Xem thêm"
          variant="secondary"
          loading={history.isFetchingNextPage}
          onPress={() => void history.fetchNextPage()}
          style={{ marginTop: space.lg, alignSelf: 'center' }}
        />
      )}
    </Screen>
  );
}
