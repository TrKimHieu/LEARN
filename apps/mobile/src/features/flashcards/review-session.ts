import type { DueFlashcard, ReviewGrade } from '@/contracts';
import { tr } from '@/i18n';

/** Bốn Mức nhớ lấy thẳng từ contracts, không định nghĩa lại. */
export type Grade = ReviewGrade;

export type SessionCard = Pick<DueFlashcard, 'id' | 'front' | 'back' | 'sourceQuote'>;

/** Mức nhớ đã chọn, chờ máy chủ xác nhận. Giữ nguyên cả key và giờ chấm để gửi lại không bị chấm hai lần. */
export interface PendingGrade {
  cardId: string;
  grade: Grade;
  reviewedAt: string;
  key: string;
}

export interface SessionState {
  cards: readonly SessionCard[];
  index: number;
  revealed: boolean;
  pending: PendingGrade | null;
  reviewed: number;
}

/** Hai Mức nhớ, dùng cho mọi phiên ôn thẻ và câu hỏi đến hạn. */
export const GRADES: readonly { grade: Grade; label: string }[] = [
  { grade: 'AGAIN', label: tr('Chưa thuộc') },
  { grade: 'GOOD', label: tr('Thuộc') },
];

/** Vuốt đủ xa mới tính: phải = Thuộc, trái = Chưa thuộc. Lịch ôn (SM-2) vẫn do server tính từ AGAIN/GOOD. */
export const SWIPE_DISTANCE = 96;
export function swipeGrade(dx: number): Grade | null {
  'worklet';
  return dx >= SWIPE_DISTANCE ? 'GOOD' : dx <= -SWIPE_DISTANCE ? 'AGAIN' : null;
}

/** Danh sách thẻ được chụp lúc mở phiên: ôn xong một thẻ không làm đổi hàng đang đi. */
export function startSession(cards: readonly SessionCard[]): SessionState {
  return { cards, index: 0, revealed: false, pending: null, reviewed: 0 };
}

export function currentCard(state: SessionState): SessionCard | null {
  return state.cards[state.index] ?? null;
}

export function isFinished(state: SessionState): boolean {
  return state.index >= state.cards.length;
}

export function progressLabel(state: SessionState): string {
  const total = state.cards.length;
  return `${Math.min(state.index + 1, total)}/${total}`;
}

export function reveal(state: SessionState): SessionState {
  return isFinished(state) || state.revealed ? state : { ...state, revealed: true };
}

/**
 * Chấm Thuộc / Chưa thuộc, lật hay chưa đều được; khi đã có lượt chờ xác nhận thì giữ nguyên lượt đó
 * (cùng mức, giờ và key) để gửi lại sau lỗi mạng cho ra đúng một lần chấm.
 */
export function choose(
  state: SessionState,
  grade: Grade,
  now: Date,
  newKey: () => string,
): SessionState {
  const card = currentCard(state);
  if (!card || state.pending) return state;
  return {
    ...state,
    pending: { cardId: card.id, grade, reviewedAt: now.toISOString(), key: newKey() },
  };
}

/** Thẻ đã bị xoá ở nơi khác, gửi lại cũng vậy: sang thẻ kế tiếp, không tính là đã ôn. */
export function skipPending(state: SessionState): SessionState {
  return state.pending ? { ...confirmPending(state), reviewed: state.reviewed } : state;
}

/** Máy chủ đã nhận lượt chấm: sang thẻ kế tiếp, mặt sau ẩn lại. */
export function confirmPending(state: SessionState): SessionState {
  if (!state.pending) return state;
  return {
    ...state,
    index: state.index + 1,
    revealed: false,
    pending: null,
    reviewed: state.reviewed + 1,
  };
}
