import type { FlashcardAnswerCheck } from '@/contracts';

/** Câu báo kết quả so đáp án nói; kèm đáp án khi chưa khớp hẳn. */
export function verdictText(verdict: FlashcardAnswerCheck['verdict'], back: string): string {
  if (verdict === 'match') return 'Khớp đáp án';
  return `${verdict === 'close' ? 'Gần đúng' : 'Chưa khớp'}. Đáp án: ${back}`;
}
