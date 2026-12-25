import sanitizeHtml from 'sanitize-html';
import { sanitizeMarkdown } from './sanitize-markdown';
import { LessonOutput } from '../schemas/output';
import type { LessonOutputT } from '../schemas/output';
import { estimateTokens } from '../chunker';
import { locateQuote } from './quote';

export interface ValidateLessonContext {
  /** Danh sách id chunk hợp lệ thuộc tài liệu đang xử lý. */
  availableChunkIds: string[];
  /** Map id chunk → nội dung, dùng cho kiểm tra bám nguồn. */
  chunkContentById: Map<string, string>;
  /** Tiêu đề lesson đã tồn tại trong Course (chống trùng). */
  existingLessonTitles: string[];
  existChunks?: 'all' | (string | null)[];
  /** Lượt gọi cuối: bỏ câu hỏi không chứng minh được thay vì loại cả bài. */
  dropUnproven?: boolean;
}

export type LessonValidationResult =
  | { ok: true; lesson: LessonOutputT; confidence: 'HIGH' | 'LOW'; confidenceReason?: string }
  | { ok: false; errors: string[] };

const FORBIDDEN_OPTIONS = [
  'tất cả đáp án',
  'tất cả các đáp án',
  'all of the above',
  'tất cả phương án',
];
/**
 * Chuẩn hoá giống bộ chấm của API (`exercises.service.ts#normalize`): bỏ dấu, đ→d, thường, gộp
 * khoảng trắng. Cùng một quy tắc thì câu qua kiểm trùng ở đây mới chấm đúng được ở API, và văn bản
 * NFD (PDF) vẫn khớp đáp án NFC của model.
 */
const normalize = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const VIETNAMESE_TOKEN_PATTERN = /\p{L}{6,}/gu;

/** Tầng 2 — luật nghiệp vụ. Trả về danh sách lỗi (rỗng = hợp lệ). */
export function businessRuleViolations(lesson: LessonOutputT): string[] {
  const errors: string[] = [];
  for (const ex of lesson.exercises) {
    for (const q of ex.questions) {
      const promptNorm = normalize(q.prompt);
      if (q.type === 'MULTIPLE_CHOICE') {
        const correct = q.options.filter((o) => o.isCorrect);
        if (correct.length !== 1) {
          errors.push(
            `Câu "${q.prompt.slice(0, 40)}..." phải có đúng một đáp án đúng (có ${correct.length}).`,
          );
        }
        const contents = q.options.map((o) => normalize(o.content));
        if (new Set(contents).size !== contents.length) {
          errors.push(`Câu "${q.prompt.slice(0, 40)}..." có hai lựa chọn trùng nội dung.`);
        }
        for (const o of q.options) {
          if (FORBIDDEN_OPTIONS.some((f) => normalize(o.content).includes(normalize(f)))) {
            errors.push(`Câu "${q.prompt.slice(0, 40)}..." có lựa chọn kiểu "Tất cả đáp án trên".`);
          }
        }
        const correctLength = Math.max(...correct.map((o) => o.content.length));
        const avgWrongLength =
          q.options.filter((o) => !o.isCorrect).reduce((a, o) => a + o.content.length, 0) /
          Math.max(q.options.filter((o) => !o.isCorrect).length, 1);
        if (avgWrongLength > 0 && correctLength > avgWrongLength * 2) {
          errors.push(
            `Câu "${q.prompt.slice(0, 40)}..." đáp án đúng dài gấp đôi các lựa chọn khác.`,
          );
        }
      }
      if (q.type === 'MATCHING') {
        const lefts = q.pairs.map((p) => normalize(p.left));
        const rights = q.pairs.map((p) => normalize(p.right));
        if (new Set(lefts).size !== lefts.length || new Set(rights).size !== rights.length)
          errors.push(`Câu "${q.prompt.slice(0, 40)}..." (MATCHING) có hai cặp trùng vế.`);
      }
      if (q.type === 'ORDERING') {
        const steps = q.steps.map(normalize);
        if (new Set(steps).size !== steps.length)
          errors.push(`Câu "${q.prompt.slice(0, 40)}..." (ORDERING) có hai bước trùng bước.`);
      }
      if (q.type === 'FILL_BLANK') {
        const bank = [q.answer, ...q.distractors].map(normalize);
        if (new Set(bank).size !== bank.length)
          errors.push(
            `Câu "${q.prompt.slice(0, 40)}..." (FILL_BLANK) có từ nhiễu trùng đáp án hoặc trùng nhau.`,
          );
      }
      if (q.explanation && normalize(q.explanation).includes(promptNorm)) {
        errors.push(`Câu "${q.prompt.slice(0, 40)}..." giải thích lặp nguyên văn câu hỏi.`);
      }
    }
  }
  const questions = lesson.exercises.flatMap((e) => e.questions);
  const types = new Set(questions.map((q) => q.type));
  if (questions.length >= 3 && types.size < 3)
    errors.push(
      `Bài có ${questions.length} câu phải dùng ít nhất 3 dạng câu khác nhau (đang có ${types.size}).`,
    );
  if (lesson.contentMd.length < 200) errors.push('Nội dung lesson quá ngắn (< 200 ký tự).');
  if (/(<script|javascript:|onclick=)/i.test(lesson.contentMd)) {
    errors.push('Nội dung chứa HTML/script không hợp lệ.');
  }
  return errors;
}

/** Tầng 3 — kiểm tra bám nguồn. Lấy mẫu 2 thuật ngữ dài nhất, đối chiếu với chunk đã khai. */
export function confidenceScore(lesson: LessonOutputT, chunks: Map<string, string>): number {
  const declared = lesson.sourceChunkIds.filter((id) => chunks.has(id));
  if (declared.length === 0) return 0;
  const text = lesson.contentMd.toLowerCase();
  const terms = Array.from(text.matchAll(VIETNAMESE_TOKEN_PATTERN))
    .map((m) => m[0])
    .filter((t) => t.length >= 6 && !COMMON_WORDS.has(t))
    .sort((a, b) => b.length - a.length)
    .slice(0, 2);
  if (terms.length === 0) return 1;
  let matched = 0;
  for (const term of terms) {
    const hit = declared.some((id) => (chunks.get(id) ?? '').toLowerCase().includes(term));
    if (hit) matched += 1;
  }
  return matched / terms.length;
}

const COMMON_WORDS = new Set([
  'learning',
  'learn',
  'câu hỏi',
  'ghi chú',
  'vấn đề',
  'phương',
  'nhiệm vụ',
  'thông tin',
]);

/**
 * Tầng 4 — vệ sinh dữ liệu: bỏ thẻ HTML/JS, chuẩn hoá khoảng trắng, giới hạn độ dài.
 */
export function sanitizeLessonOutput(raw: LessonOutputT): LessonOutputT {
  const clean = (s: string, max: number): string =>
    sanitizeHtml(s, { allowedTags: [], allowedAttributes: {} })
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]{2,}/g, ' ')
      .trim()
      .slice(0, max);

  return {
    ...raw,
    title: clean(raw.title, 200),
    summary: clean(raw.summary, 500),
    // Markdown đi qua bộ vệ sinh riêng: `sanitize-html` escape `<`/`>`/`&` và xoá `<T>` như thẻ,
    // làm hỏng code trong bài (xem sanitize-markdown.ts).
    contentMd: sanitizeMarkdown(raw.contentMd).slice(0, 12000),
    exercises: raw.exercises.map((ex) => ({
      ...ex,
      title: clean(ex.title ?? '', 200),
      instruction: clean(ex.instruction ?? '', 500),
      questions: ex.questions.map((q) => {
        const base = {
          ...q,
          prompt: clean(q.prompt, 5000),
          explanation: clean(q.explanation, 5000),
        };
        if (base.type === 'MULTIPLE_CHOICE') {
          return {
            ...base,
            ...(base.passage ? { passage: clean(base.passage, 600) } : {}),
            options: base.options.map((o) => ({ ...o, content: clean(o.content, 2000) })),
          };
        }
        if (base.type === 'MATCHING') {
          return {
            ...base,
            pairs: base.pairs.map((p) => ({
              left: clean(p.left, 200),
              right: clean(p.right, 300),
            })),
          };
        }
        if (base.type === 'ORDERING')
          return { ...base, steps: base.steps.map((x) => clean(x, 300)) };
        if (base.type === 'FILL_BLANK')
          return { ...base, distractors: base.distractors.map((x) => clean(x, 200)) };
        return base;
      }),
    })),
  };
}

/** Trích dẫn `[n]` trong contentMd: n là thứ tự (từ 1) trong sourceChunkIds. Không phải link `[n](url)`. */
export const CITATION_RE = /\[(\d{1,3})\](?!\()/g;

/** Chỉ bắt số vượt danh sách nguồn; bài không có `[n]` bị hạ độ tin cậy ở `lacksCitations`. */
export function citationErrors(contentMd: string, sourceCount: number): string[] {
  const bad = [...contentMd.matchAll(CITATION_RE)]
    .map((m) => Number(m[1]))
    .filter((n) => n < 1 || n > sourceCount);
  return bad.length > 0
    ? [
        `Trích dẫn [n] phải từ [1] đến [${sourceCount}] theo thứ tự sourceChunkIds; sai: ${[...new Set(bad)].map((n) => `[${n}]`).join(', ')}`,
      ]
    : [];
}

/** Đoạn văn từ độ dài này mà không có `[n]` nào thì coi là chưa rõ nguồn. */
const LONG_PARAGRAPH_CHARS = 300;

/** Bài không có trích dẫn nào, hoặc có đoạn văn dài không trích dẫn (bỏ qua khối mã, tiêu đề, bảng). */
export function lacksCitations(contentMd: string): boolean {
  const cited = (s: string) => s.search(CITATION_RE) >= 0;
  if (!cited(contentMd)) return true;
  return contentMd
    .replace(/```[\s\S]*?(```|$)/g, '')
    .split(/\n\s*\n/)
    .some((x) => !/^\s*[#|]/.test(x) && x.trim().length >= LONG_PARAGRAPH_CHARS && !cited(x));
}

/**
 * Kiểm câu trích của từng câu hỏi và thay bằng đúng chữ của chunk. Câu điền khuyết còn phải chứa đáp
 * án trong câu trích. `unproven` là các câu không chứng minh được, đã bị bỏ khỏi `lesson`.
 * Chỉ chứng minh câu trích CÓ THẬT; việc nó có đỡ được đáp án hay không vẫn dựa vào mô hình.
 */
export function groundQuotes(
  lesson: LessonOutputT,
  chunks: Map<string, string>,
): { lesson: LessonOutputT; unproven: string[] } {
  const unproven: string[] = [];
  const exercises = lesson.exercises.map((ex) => ({
    ...ex,
    questions: ex.questions.flatMap((q) => {
      const quote = locateQuote(chunks.get(q.sourceChunkId) ?? '', q.sourceQuote);
      if (!quote || (q.type === 'FILL_BLANK' && !normalize(quote).includes(normalize(q.answer)))) {
        unproven.push(q.prompt);
        return [];
      }
      return [{ ...q, sourceQuote: quote }];
    }),
  }));
  return {
    lesson: { ...lesson, exercises: exercises.filter((ex) => ex.questions.length > 0) },
    unproven,
  };
}

const words = (s: string): string[] =>
  normalize(s)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 3);

/**
 * Bám nguồn cho dạng câu mới (E3): đáp án điền khuyết phải có nguyên văn trong chunk nguồn, mỗi
 * vế phải của MATCHING phải có ít nhất một từ (≥3 ký tự) của chunk. Chunk không tìm thấy thì bỏ qua
 * (đã có kiểm tra chunkId riêng).
 */
export function groundingErrors(lesson: LessonOutputT, chunks: Map<string, string>): string[] {
  const errors: string[] = [];
  for (const q of lesson.exercises.flatMap((e) => e.questions)) {
    const source = chunks.get(q.sourceChunkId);
    if (source === undefined) continue;
    const text = normalize(source);
    if (q.type === 'MULTIPLE_CHOICE' && q.passage && !text.includes(normalize(q.passage)))
      errors.push(
        `Đoạn trích "${q.passage.slice(0, 40)}..." không có nguyên văn trong tài liệu nguồn.`,
      );
    if (q.type === 'FILL_BLANK' && !text.includes(normalize(q.answer)))
      errors.push(`Đáp án điền khuyết "${q.answer}" không có trong tài liệu nguồn.`);
    if (q.type === 'MATCHING') {
      const vocab = new Set(words(source));
      for (const p of q.pairs)
        if (!words(p.right).some((w) => vocab.has(w)))
          errors.push(`Vế "${p.right}" của câu nối không bám tài liệu nguồn.`);
    }
  }
  return errors;
}

/**
 * Validation 4 tầng — HANDBOOK §8.4. Chạy tuần tự: schema → luật nghiệp vụ → bám nguồn → vệ sinh.
 */
export function validateLessonOutput(
  raw: unknown,
  ctx: ValidateLessonContext,
): LessonValidationResult {
  const parsed = LessonOutput.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    };
  }
  const ruleErrors = businessRuleViolations(parsed.data);
  if (ruleErrors.length > 0) return { ok: false, errors: ruleErrors };

  const invalidChunks = parsed.data.sourceChunkIds.filter(
    (id) => !ctx.availableChunkIds.includes(id),
  );
  if (invalidChunks.length > 0) {
    return {
      ok: false,
      errors: [`sourceChunkIds chứa id không tồn tại: ${invalidChunks.join(', ')}`],
    };
  }
  const groundErrors = groundingErrors(parsed.data, ctx.chunkContentById);
  if (groundErrors.length > 0) return { ok: false, errors: groundErrors };
  const citeErrors = citationErrors(parsed.data.contentMd, parsed.data.sourceChunkIds.length);
  if (citeErrors.length > 0) return { ok: false, errors: citeErrors };
  if (ctx.existingLessonTitles.includes(parsed.data.title.trim().toLowerCase())) {
    return { ok: false, errors: [`Tiêu đề lesson trùng bài đã có: "${parsed.data.title}"`] };
  }

  const grounded = groundQuotes(parsed.data, ctx.chunkContentById);
  if (
    grounded.unproven.length > 0 &&
    (!ctx.dropUnproven || grounded.lesson.exercises.length === 0)
  ) {
    return {
      ok: false,
      errors: grounded.unproven.map(
        (prompt) =>
          `Câu "${prompt.slice(0, 40)}..." thiếu sourceQuote chép nguyên văn từ chunk nguồn.`,
      ),
    };
  }

  const cleaned = sanitizeLessonOutput(grounded.lesson);
  if (estimateTokens(cleaned.contentMd) < 50) {
    return { ok: false, errors: ['Nội dung sau khi làm sạch quá ngắn.'] };
  }

  const low =
    confidenceScore(cleaned, ctx.chunkContentById) < 0.5 || lacksCitations(cleaned.contentMd);
  return {
    ok: true,
    lesson: cleaned,
    confidence: low ? 'LOW' : 'HIGH',
    confidenceReason: low
      ? 'Nội dung có thể lệch khỏi tài liệu gốc — hãy kiểm tra lại.'
      : undefined,
  };
}
