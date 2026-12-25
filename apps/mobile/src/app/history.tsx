import { Button, Card, EmptyState, ErrorState, ListScreen, Skeleton } from '@/components/ui';
import { HistoryRow } from '@/features/learning/components/history-list';
import { useProgressHistoryPages } from '@/features/learning/learning-api';
import { errorDetail, errorText } from '@/lib/api-client';
import { tr } from '@/i18n';

const PAGE_SIZE = 10;

export default function HistoryScreen() {
  const history = useProgressHistoryPages(PAGE_SIZE);
  const items = history.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <ListScreen
      data={items}
      keyOf={(item) => item.id}
      onRefresh={() => history.refetch()}
      renderItem={(item) => (
        <Card padded={false}>
          <HistoryRow item={item} />
        </Card>
      )}
      header={
        <>
          {history.isLoading && <Skeleton height={240} />}
          {!history.data && !history.isLoading && (
            <ErrorState
              title={tr('Không tải được lịch sử')}
              description={errorText(history.error, tr('Vui lòng thử lại.'))}
              detail={errorDetail(history.error)}
              onRetry={() => void history.refetch()}
            />
          )}
          {history.data && items.length === 0 && (
            <EmptyState title={tr('Chưa có lần làm bài nào')} />
          )}
        </>
      }
      footer={
        history.hasNextPage ? (
          <Button
            label={tr('Xem thêm')}
            variant="secondary"
            loading={history.isFetchingNextPage}
            onPress={() => void history.fetchNextPage()}
            style={{ alignSelf: 'center' }}
          />
        ) : null
      }
    />
  );
}
