import type { DeckSummary } from '@/contracts';
import { tr } from '@/i18n';

type Counts = Pick<DeckSummary, 'cardCount' | 'newCount' | 'learningCount' | 'dueCount'>;

/** Ba số theo thứ tự cố định; giữ cả số 0 để vị trí không nhảy khi dữ liệu đổi. */
export function deckStats(deck: Counts) {
  return [
    { key: 'new', label: tr('Mới'), value: deck.newCount },
    { key: 'learning', label: tr('Đang học'), value: deck.learningCount },
    { key: 'due', label: tr('Đến hạn'), value: deck.dueCount },
  ] as const;
}

export function cardCountLabel(count: number): string {
  return count === 0 ? tr('Chưa có thẻ') : tr('{0} thẻ', count);
}
