/**
 * So câu trả lời tự do (gõ hoặc đọc chính tả) với đáp án, hai lớp:
 * 1. So chuỗi gần đúng sau khi chuẩn hoá: chịu được lỗi nhận giọng nhỏ, không tốn gì.
 * 2. Độ giống vector câu (embedding), chia 3 vùng match / close / miss.
 * Không chấm ngữ nghĩa bằng LLM: vùng "close" để người học tự quyết.
 */

export type AnswerVerdict = 'match' | 'close' | 'miss';

/** Embed nhiều câu một lượt; trả null khi chưa cấu hình hoặc gọi lỗi, khi đó chỉ còn lớp 1. */
export type EmbedFn = (texts: string[]) => Promise<number[][] | null>;

/** shortcut: ngưỡng ước lượng, chưa dò trên dữ liệu tiếng Việt thật; chỉnh khi có log câu trả lời. */
export const MATCH_SIMILARITY = 0.85;
export const CLOSE_SIMILARITY = 0.6;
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

export function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * (b[i] ?? 0);
    na += a[i]! ** 2;
    nb += (b[i] ?? 0) ** 2;
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

export function verdictOf(similarity: number): AnswerVerdict {
  if (similarity >= MATCH_SIMILARITY) return 'match';
  return similarity >= CLOSE_SIMILARITY ? 'close' : 'miss';
}

/** Lớp 1 rồi lớp 2. `similarity` null nghĩa là không có embedding để so. */
export async function matchAnswer(
  given: string,
  expected: string,
  embed: EmbedFn,
): Promise<{ verdict: AnswerVerdict; similarity: number | null }> {
  if (fuzzyMatch(given, [expected])) return { verdict: 'match', similarity: 1 };
  if (!normalize(given)) return { verdict: 'miss', similarity: null };
  const vectors = await embed([given, expected]);
  if (!vectors || vectors.length < 2) return { verdict: 'miss', similarity: null };
  const similarity = cosine(vectors[0]!, vectors[1]!);
  return { verdict: verdictOf(similarity), similarity };
}
