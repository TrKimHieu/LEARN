import { sm2, type DueFlashcard, type ReviewGrade, type ReviewQueueItem, type Sm2State } from '@learn/contracts';

/** Bốn Mức nhớ lấy thẳng từ contracts, không định nghĩa lại. */
export type Grade = ReviewGrade;

/** `kind`/`context` chỉ có ở hàng đợi "Ôn tập" chung; phiên ôn một bộ thẻ thì bỏ trống. */
export type SessionCard = Pick<DueFlashcard, 'id' | 'front' | 'back'> & {
  kind?: ReviewQueueItem['kind'];
  /** Nhãn nguồn: "Khoá · Bài tập · Bài" hoặc "Bộ · Thẻ". */
  context?: string;
  /** Trạng thái SM-2 để xem trước khoảng ngày; thiếu khi máy chủ cũ. */
  sm?: Sm2State;
  courseId?: string;
  lessonId?: string;
  deckId?: string;
};

function smOf(i: {
  easeFactor?: number;
  intervalDays?: number;
  repetitions?: number;
  lapses?: number;
}): Sm2State | undefined {
  if (i.easeFactor === undefined || i.intervalDays === undefined || i.repetitions === undefined)
    return undefined;
  return { easeFactor: i.easeFactor, intervalDays: i.intervalDays, repetitions: i.repetitions, lapses: i.lapses ?? 0 };
}

export function toSessionCard(item: ReviewQueueItem): SessionCard {
  if (item.kind === 'flashcard')
    return {
      kind: 'flashcard',
      id: item.id,
      front: item.front,
      back: item.back,
      context: `${item.deckTitle} · Thẻ`,
      deckId: item.deckId,
      ...withSm(smOf(item)),
    };
  return {
    kind: 'question',
    id: item.questionId,
    front: item.prompt,
    back: item.explanation
      ? `${item.answerText}

${item.explanation}`
      : item.answerText,
    // Hàng ôn có cả câu trả lời đúng (hạn muộn hơn), nên ghi "Bài tập", không ghi "Câu sai".
    context: `${item.courseTitle} · Bài tập · ${item.lessonTitle}`,
    courseId: item.courseId,
    lessonId: item.lessonId,
    ...withSm(smOf(item)),
  };
}

function withSm(sm: Sm2State | undefined): { sm?: Sm2State } {
  return sm ? { sm } : {};
}

/** Khoảng ngày nếu chấm `grade`, theo đúng SM-2 của máy chủ; `null` khi thiếu trạng thái. */
export function gradeHint(sm: Sm2State | undefined, grade: Grade): string | null {
  return sm ? `${sm2(sm, grade).intervalDays} ngày` : null;
}

/** "10 thẻ, 2 câu bài tập". Phiên ôn một bộ (không có `kind`) tính là thẻ. */
export function queueBreakdown(cards: readonly SessionCard[]): string {
  const questions = cards.filter((c) => c.kind === 'question').length;
  const flashcards = cards.length - questions;
  return [flashcards > 0 && `${flashcards} thẻ`, questions > 0 && `${questions} câu bài tập`]
    .filter(Boolean)
    .join(', ');
}

/** Mức nhớ đã chọn, chờ máy chủ xác nhận. Giữ nguyên cả key và giờ chấm để gửi lại không bị chấm hai lần. */
export interface PendingGrade {
  cardId: string;
  grade: Grade;
  reviewedAt: string;
  key: string;
  /** Loại thẻ lúc chấm (hàng đợi chung): id câu hỏi và id thẻ có thể trùng nhau. */
  kind?: SessionCard['kind'];
}

export interface SessionState {
  cards: readonly SessionCard[];
  index: number;
  revealed: boolean;
  pending: PendingGrade | null;
  reviewed: number;
  /** Mức đã được máy chủ xác nhận, theo thứ tự — cho màn ôn xong. */
  grades: readonly Grade[];
}

/** Hai lựa chọn khi ôn: chưa thuộc (AGAIN) hoặc thuộc (GOOD). Máy chủ vẫn nhận đủ 4 mức. */
export const GRADES: ReadonlyArray<{ grade: Grade; label: string }> = [
  { grade: 'AGAIN', label: 'Chưa thuộc' },
  { grade: 'GOOD', label: 'Thuộc' },
];

/** Danh sách thẻ được chụp lúc mở phiên: ôn xong một thẻ không làm đổi hàng đang đi. */
export function startSession(cards: readonly SessionCard[]): SessionState {
  return { cards, index: 0, revealed: false, pending: null, reviewed: 0, grades: [] };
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
 * Chọn Mức nhớ. Chỉ sau khi lật thẻ; khi đã có lượt chờ xác nhận thì giữ nguyên lượt đó
 * (cùng mức, giờ và key) để gửi lại sau lỗi mạng cho ra đúng một lần chấm.
 */
export function choose(
  state: SessionState,
  grade: Grade,
  now: Date,
  newKey: () => string,
): SessionState {
  const card = currentCard(state);
  if (!card || !state.revealed || state.pending) return state;
  return {
    ...state,
    pending: {
      cardId: card.id,
      grade,
      reviewedAt: now.toISOString(),
      key: newKey(),
      ...(card.kind ? { kind: card.kind } : {}),
    },
  };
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
    grades: [...state.grades, state.pending.grade],
  };
}

/** `/review?course=<id>`: chỉ câu hỏi của khoá và thẻ thuộc bộ gắn khoá đó. */
export function onlyCourse(
  cards: readonly SessionCard[],
  courseId: string | null,
  deckCourse: ReadonlyMap<string, string | null>,
): SessionCard[] {
  if (!courseId) return [...cards];
  return cards.filter((c) =>
    c.kind === 'question' ? c.courseId === courseId : deckCourse.get(c.deckId ?? '') === courseId,
  );
}

/** Hoàn tác lượt chấm cuối (chưa gửi lên máy chủ): quay lại thẻ đó, mặt sau đang mở. */
export function undoLast(state: SessionState): SessionState {
  if (state.index === 0 || state.grades.length === 0) return state;
  return {
    ...state,
    index: state.index - 1,
    revealed: true,
    pending: null,
    reviewed: state.reviewed - 1,
    grades: state.grades.slice(0, -1),
  };
}
