import type { FlashcardAnswerCheck } from '@/contracts';
import { tr } from '@/i18n';

/** Câu báo kết quả so đáp án nói; kèm đáp án khi chưa khớp hẳn. */
export function verdictText(verdict: FlashcardAnswerCheck['verdict'], back: string): string {
  if (verdict === 'match') return tr('Khớp đáp án');
  return verdict === 'close'
    ? tr('Gần đúng. Đáp án: {0}', back)
    : tr('Chưa khớp. Đáp án: {0}', back);
}
