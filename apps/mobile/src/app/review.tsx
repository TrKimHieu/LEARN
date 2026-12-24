import { useLocalSearchParams } from 'expo-router';
import { ErrorState, LoadingState, Screen } from '@/components/ui';
import { ReviewSession } from '@/features/reviews/components/review-session';
import { nextReviewHref } from '@/features/reviews/review-chain';
import { useReviewQueue } from '@/features/reviews/reviews-api';
import { errorDetail, errorText } from '@/lib/api-client';
import { useSnapshot } from '@/lib/use-snapshot';

export default function ReviewScreen() {
  const next = nextReviewHref(useLocalSearchParams<{ then?: string }>().then);
  const due = useReviewQueue();
  const data = useSnapshot(due);

  if (!data && (due.isLoading || due.data)) {
    return (
      <Screen width="reading">
        <LoadingState rows={2} height={160} label="Đang tải thẻ ôn" />
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen width="reading">
        <ErrorState
          title="Không tải được thẻ ôn"
          description={errorText(due.error, 'Vui lòng thử lại.')}
          detail={errorDetail(due.error)}
          onRetry={() => void due.refetch()}
        />
      </Screen>
    );
  }

  return (
    <>
      <ReviewSession items={data.items} next={next} />
    </>
  );
}
