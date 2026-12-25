import { useLocalSearchParams } from 'expo-router';
import { ErrorState, LoadingState, Screen } from '@/components/ui';
import { CardReviewSession } from '@/features/flashcards/components/card-review-session';
import { useDueCards } from '@/features/flashcards/flashcards-api';
import { errorText } from '@/lib/api-client';
import { useSnapshot } from '@/lib/use-snapshot';
import { nextReviewHref } from '@/features/reviews/review-chain';
import { tr } from '@/i18n';

/** `?deck=<id>` ôn một bộ; không có thì "Ôn hôm nay" gom mọi thẻ đến hạn. */
export default function DeckReviewScreen() {
  const { deck, then } = useLocalSearchParams<{ deck?: string; then?: string }>();
  const next = nextReviewHref(then);
  const due = useDueCards(deck ?? null);
  const data = useSnapshot(due);
  if (!data && (due.isLoading || due.data)) {
    return (
      <Screen width="reading">
        <LoadingState rows={1} height={220} label={tr('Đang tải thẻ cần ôn')} />
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen width="reading">
        <ErrorState
          title={tr('Không tải được thẻ cần ôn')}
          description={errorText(due.error, tr('Vui lòng thử lại.'))}
          onRetry={() => due.refetch()}
        />
      </Screen>
    );
  }
  return (
    <>
      <CardReviewSession data={data} next={next} />
    </>
  );
}
