import { fuzzyMatch, normalize } from '@learn/contracts';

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

export { fuzzyMatch, normalize };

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
