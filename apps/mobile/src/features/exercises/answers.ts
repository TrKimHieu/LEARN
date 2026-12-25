import type { ExerciseRead, SubmitExerciseInput } from '@/contracts';
import { tr } from '@/i18n';

export type Question = ExerciseRead['questions'][number];
export type QuestionType = Question['type'];
export type Answer = SubmitExerciseInput['answers'][number];
export type AnswerState = Record<string, Answer>;

/** Đoạn trích để đọc trước khi trả lời (câu đọc hiểu); null với câu thường. */
export function passageOf(q: Question): string | null {
  return q.payload && 'passage' in q.payload ? q.payload.passage : null;
}

/**
 * Đáp án đúng chỉ tồn tại trong `SubmissionResult` — tức là chỉ sau khi nộp bài `[SPEC]`. Kiểu từ
 * API là `unknown` (`{ optionId?, value?, acceptable? }`), bóc tách phòng thủ như web.
 */
export function describeCorrect(q: Question, correct: unknown): string | null {
  if (correct === null || typeof correct !== 'object') return null;
  const c = correct as {
    optionId?: unknown;
    value?: unknown;
    acceptable?: unknown;
    pairs?: unknown;
    order?: unknown;
  };
  if (Array.isArray(c.pairs)) return pairsText(c.pairs as { left: string; right: string }[]);
  if (Array.isArray(c.order)) return orderText(c.order as string[]);
  if (q.type === 'MULTIPLE_CHOICE' && typeof c.optionId === 'string') {
    const opt = q.options.find((o) => o.id === c.optionId);
    return opt ? `${opt.label}. ${opt.content}` : null;
  }
  if (q.type === 'TRUE_FALSE' && typeof c.value === 'boolean')
    return c.value ? tr('Đúng') : tr('Sai');
  if (Array.isArray(c.acceptable)) {
    const list = c.acceptable.filter((x): x is string => typeof x === 'string');
    return list.length > 0 ? list.join(' · ') : null;
  }
  return null;
}

/** Đọc đáp án đúng có cấu trúc để tô ngay trên ô; thiếu hoặc sai dạng thì coi như không biết. */
const field = (correct: unknown, key: string): unknown =>
  correct !== null && typeof correct === 'object'
    ? (correct as Record<string, unknown>)[key]
    : undefined;
export const correctValue = (correct: unknown): boolean | null => {
  const v = field(correct, 'value');
  return typeof v === 'boolean' ? v : null;
};
export const correctPairs = (correct: unknown): { left: string; right: string }[] => {
  const v = field(correct, 'pairs');
  return Array.isArray(v) ? v : [];
};
export const correctOrder = (correct: unknown): string[] => {
  const v = field(correct, 'order');
  return Array.isArray(v) ? v : [];
};

export function correctOptionId(correct: unknown): string | null {
  if (correct === null || typeof correct !== 'object') return null;
  const id = (correct as { optionId?: unknown }).optionId;
  return typeof id === 'string' ? id : null;
}

export function describeGiven(q: Question, a: Answer | undefined): string | null {
  if (!a) return null;
  if (a.type === 'MULTIPLE_CHOICE') {
    const opt = q.options.find((o) => o.id === a.optionId);
    return opt ? `${opt.label}. ${opt.content}` : null;
  }
  if (a.type === 'TRUE_FALSE') return a.value ? tr('Đúng') : tr('Sai');
  if (a.type === 'MATCHING') return pairsText(a.pairs);
  if (a.type === 'ORDERING') return orderText(a.order);
  return a.text;
}

const pairsText = (pairs: { left: string; right: string }[]) =>
  pairs.map((p) => `${p.left} → ${p.right}`).join(' · ') || null;
const orderText = (order: string[]) => order.map((s, i) => `${i + 1}. ${s}`).join(' · ') || null;

/** Bước kế tiếp sau khi nộp: bài tập chưa đạt sau bài hiện tại, rồi quay vòng về đầu. */
export function nextUnpassedExercise(data: Pick<ExerciseRead, 'id' | 'exercises'>) {
  // Loại bài tập hiện tại khỏi ứng viên — `data.exercises` có thể chưa kịp làm mới sau lượt nộp.
  const position = data.exercises.findIndex((e) => e.id === data.id);
  return (
    data.exercises.slice(position + 1).find((e) => !e.passed) ??
    data.exercises.slice(0, Math.max(position, 0)).find((e) => !e.passed)
  );
}
