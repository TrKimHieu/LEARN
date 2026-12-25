import { useLocalSearchParams } from 'expo-router';
import { ErrorState, LoadingState, Screen } from '@/components/ui';
import { MistakesSession } from '@/features/reviews/components/mistakes-session';
import { useMistakes } from '@/features/reviews/mistakes-api';
import { nextReviewHref } from '@/features/reviews/review-chain';
import { errorText } from '@/lib/api-client';
import { useSnapshot } from '@/lib/use-snapshot';
import { tr } from '@/i18n';

/** Phiên luyện kho lỗi sai. Chụp danh sách lúc mở: câu vừa khép không biến mất giữa phiên. */
export default function MistakesScreen() {
  const next = nextReviewHref(useLocalSearchParams<{ then?: string }>().then);
  const mistakes = useMistakes();
  const items = useSnapshot(mistakes)?.items;

  if (items) return <MistakesSession items={items} next={next} />;
  return (
    <Screen width="reading">
      {!mistakes.data && !mistakes.isLoading ? (
        <ErrorState
          title={tr('Không tải được lỗi sai')}
          description={errorText(mistakes.error, tr('Vui lòng thử lại.'))}
          onRetry={() => void mistakes.refetch()}
        />
      ) : (
        <LoadingState rows={2} height={120} label={tr('Đang tải lỗi sai')} />
      )}
    </Screen>
  );
}
