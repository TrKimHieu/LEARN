import type { SubmitExerciseInput } from './exercise';

/** Tỉ lệ ký tự giống nhau tối thiểu ở lớp 1. */
const FUZZY_RATIO = 0.85;
/** Đáp án ngắn hơn ngần này phải khớp đúng: sửa 1 ký tự ở từ ngắn là ra từ khác. */
const FUZZY_MIN_LENGTH = 6;

export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.,;:!?)]+$/g, '');
}

function levenshtein(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j]! + 1,
        cur[j - 1]! + 1,
        prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return prev[b.length]!;
}

/** Lớp 1: khớp một trong các đáp án chấp nhận sau chuẩn hoá, cho phép sai lệch nhỏ ở câu dài. */
export function fuzzyMatch(given: string, accepted: string[]): boolean {
  const g = normalize(given);
  if (!g) return false;
  return accepted.some((raw) => {
    const a = normalize(raw);
    if (a === g) return true;
    const len = Math.max(a.length, g.length);
    if (Math.min(a.length, g.length) < FUZZY_MIN_LENGTH) return false;
    return 1 - levenshtein(a, g) / len >= FUZZY_RATIO;
  });
}

/**
 * Chấm một câu bằng đáp án công khai (`correctAnswer` của `/check` và `/answer-keys`). Hàm thuần, máy chủ
 * và app offline dùng chung nên hai nơi không thể chấm khác nhau.
 */
export function gradeWithKey(
  type: string,
  correctAnswer: unknown,
  answer: SubmitExerciseInput['answers'][number],
): boolean {
  const key = (correctAnswer ?? {}) as {
    optionId?: string | null;
    value?: boolean;
    acceptable?: string[];
    pairs?: Array<{ left: string; right: string }>;
    order?: string[];
  };
  switch (type) {
    case 'MULTIPLE_CHOICE':
      return answer.type === 'MULTIPLE_CHOICE' && key.optionId === answer.optionId;
    case 'TRUE_FALSE':
      return answer.type === 'TRUE_FALSE' && key.value === answer.value;
    case 'SHORT_ANSWER':
    case 'FILL_BLANK':
      if (answer.type !== 'SHORT_ANSWER' && answer.type !== 'FILL_BLANK') return false;
      return type === 'FILL_BLANK'
        ? (key.acceptable ?? []).map(normalize).includes(normalize(answer.text))
        : fuzzyMatch(answer.text, key.acceptable ?? []);
    case 'MATCHING': {
      if (answer.type !== 'MATCHING') return false;
      // shortcut: đúng hết mới tính đúng (spec muốn điểm theo tỉ lệ cặp); nâng cấp khi chấm có điểm từng phần.
      const truth = key.pairs ?? [];
      const given = new Map(answer.pairs.map((p) => [normalize(p.left), normalize(p.right)]));
      return (
        truth.length > 0 &&
        answer.pairs.length === truth.length &&
        truth.every((p) => given.get(normalize(p.left)) === normalize(p.right))
      );
    }
    case 'ORDERING': {
      if (answer.type !== 'ORDERING') return false;
      const order = key.order ?? [];
      return (
        order.length > 0 &&
        order.length === answer.order.length &&
        order.every((step, i) => normalize(step) === normalize(answer.order[i] ?? ''))
      );
    }
    default:
      return false;
  }
}
