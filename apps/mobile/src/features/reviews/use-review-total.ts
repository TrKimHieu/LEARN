import { useDueCardCount } from '@/features/flashcards/flashcards-api';
import { reviewCounts } from './review-counts';
import { useMistakes } from './mistakes-api';
import { useReviewQueue } from './reviews-api';

/** Số mục cần ôn hôm nay, cho huy hiệu tab. */
export function useReviewTotal(): number {
  return reviewCounts({
    mistakes: useMistakes().data?.items.length ?? 0,
    due: useReviewQueue().data?.dueCount ?? 0,
    cards: useDueCardCount().data ?? 0,
  }).total;
}
