import { useLocalSearchParams } from 'expo-router';
import { ErrorState, LoadingState, Screen } from '@/components/ui';
import { ReviewSession } from '@/features/reviews/components/review-session';
import { nextReviewHref } from '@/features/reviews/review-chain';
import { useReviewQueue } from '@/features/reviews/reviews-api';
import { errorDetail, errorText } from '@/lib/api-client';
import { useSnapshot } from '@/lib/use-snapshot';
import { tr } from '@/i18n';

export default function ReviewScreen() {
  const next = nextReviewHref(useLocalSearchParams<{ then?: string }>().then);
  const due = useReviewQueue();
  const data = useSnapshot(due);

  if (!data && (due.isLoading || due.data)) {
    return (
      <Screen width="reading">
        <LoadingState rows={2} height={160} label={tr('Đang tải thẻ ôn')} />
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen width="reading">
        <ErrorState
          title={tr('Không tải được thẻ ôn')}
          description={errorText(due.error, tr('Vui lòng thử lại.'))}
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
