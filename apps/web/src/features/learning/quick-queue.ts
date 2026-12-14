import type { SubmitExerciseInput } from '@learn/contracts';

type Answer = SubmitExerciseInput['answers'][number];

export interface QuickState {
  /** Câu còn phải làm; đầu hàng là câu hiện tại. */
  queue: string[];
  /** Câu đã bị đưa lại cuối hàng một lần. */
  requeued: string[];
  /** Đáp án đầu tiên của mỗi câu, dùng để chấm điểm khi nộp. */
  firstAnswers: Record<string, Answer>;
  /** Câu sai lần đầu, đúng ở lượt làm lại. Điểm vẫn tính theo lần đầu. */
  fixed: string[];
  /** Số câu đúng ngay lần đầu. */
  firstCorrect: number;
  streak: number;
  bestStreak: number;
  checked: number;
}

export function startQuick(questionIds: string[]): QuickState {
  return {
    queue: [...questionIds],
    requeued: [],
    firstAnswers: {},
    fixed: [],
    firstCorrect: 0,
    streak: 0,
    bestStreak: 0,
    checked: 0,
  };
}

export function currentQuestion(s: QuickState): string | null {
  return s.queue[0] ?? null;
}

/** Áp dụng một lần kiểm tra đã chấm cho câu hiện tại. */
export function recordCheck(s: QuickState, answer: Answer, isCorrect: boolean): QuickState {
  const id = s.queue[0];
  if (id === undefined) return s;
  const streak = isCorrect ? s.streak + 1 : 0;
  const requeue = !isCorrect && !s.requeued.includes(id);
  return {
    queue: requeue ? [...s.queue.slice(1), id] : s.queue.slice(1),
    requeued: requeue ? [...s.requeued, id] : s.requeued,
    firstAnswers: id in s.firstAnswers ? s.firstAnswers : { ...s.firstAnswers, [id]: answer },
    fixed: isCorrect && s.requeued.includes(id) ? [...s.fixed, id] : s.fixed,
    firstCorrect: s.firstCorrect + (isCorrect && !(id in s.firstAnswers) ? 1 : 0),
    streak,
    bestStreak: Math.max(s.bestStreak, streak),
    checked: s.checked + 1,
  };
}

export function isFinished(s: QuickState): boolean {
  return s.queue.length === 0;
}

export function progress(s: QuickState): { done: number; total: number } {
  return { done: s.checked, total: s.checked + s.queue.length };
}

export function submissionAnswers(s: QuickState): Answer[] {
  return Object.values(s.firstAnswers);
}

export function canCheck(answer: Answer | undefined): boolean {
  if (!answer) return false;
  // API từ chối mảng rỗng (`min(1)`): bỏ chọn hết cặp/bước thì chưa kiểm được.
  if (answer.type === 'MATCHING') return answer.pairs.length > 0;
  if (answer.type === 'ORDERING') return answer.order.length > 0;
  return !('text' in answer) || answer.text.trim() !== '';
}

export type OptionMark = 'ok' | 'bad';

/**
 * Màu từng lựa chọn sau khi kiểm tra: chọn sai đỏ, đáp án đúng xanh. Khoá là `optionId`, hoặc
 * `'true'`/`'false'` cho câu đúng/sai. Câu tự luận không có lựa chọn nên trả `{}`.
 */
export function optionMarks(
  answer: Answer,
  correctAnswer: unknown,
  isCorrect: boolean,
): Record<string, OptionMark> {
  const c = (correctAnswer ?? {}) as { optionId?: unknown; value?: unknown };
  let picked: string;
  let right: string | null;
  if (answer.type === 'MULTIPLE_CHOICE') {
    picked = answer.optionId;
    right = typeof c.optionId === 'string' ? c.optionId : null;
  } else if (answer.type === 'TRUE_FALSE') {
    picked = String(answer.value);
    right = typeof c.value === 'boolean' ? String(c.value) : null;
  } else return {};
  if (isCorrect) return { [picked]: 'ok' };
  return right ? { [picked]: 'bad', [right]: 'ok' } : { [picked]: 'bad' };
}

/** Số lượt mỗi chặng; bài dài nghỉ một nhịp sau mỗi chặng. */
export const STAGE_SIZE = 10;

export function isCheckpoint(s: QuickState): boolean {
  return !isFinished(s) && s.checked > 0 && s.checked % STAGE_SIZE === 0;
}
