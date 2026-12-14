import type {
  OutlineNodeOutputT,
  OutlineOutputT,
  UnitOutlineOutputT,
  UnitOutputT,
} from '../schemas/output';
import { citationErrors } from '../validator/validate';

/**
 * outline@2: thêm luật bao phủ + preview dài hơn + heading path thật (chunker theo mục). Đo thật
 * ở outline@1: tài liệu 6 mục chỉ ra 2 bài — model chỉ thấy 200 ký tự đầu mỗi chunk, không có
 * heading nào, và không bị yêu cầu phủ hết tài liệu.
 */
export const OUTLINE_PROMPT_VERSION = 'outline@3';
/** Trần số chương của một khoá (spec §4 1.1). */
export const MAX_UNITS = 30;

/** Số ký tự đầu mỗi chunk đưa vào prompt outline. */
export const OUTLINE_PREVIEW_CHARS = 400;

export interface OutlineContext {
  language: 'vi' | 'en';
  chunks: Array<{ id: string; headingPath: string; preview: string }>;
  previousError?: string;
  /** Số chương tối đa cho lượt gọi này (tài liệu dài chia batch thì chia đều trần MAX_UNITS). */
  maxUnits?: number;
}

export function outlinePrompt(ctx: OutlineContext): string {
  const lines = [
    `Bạn là kiến trúc sư nội dung cho nền tảng học tập LEARN.`,
    `Nhiệm vụ: lập outline (dàn bài) khóa học theo CHƯƠNG từ tài liệu người dùng cung cấp.`,
    ``,
    `LUẬT BẮT BUỘC:`,
    `- CHỈ dùng thông tin trong tài liệu được cung cấp. KHÔNG thêm kiến thức ngoài.`,
    `- Ngôn ngữ đầu ra: ${ctx.language === 'vi' ? 'tiếng Việt' : 'tiếng Anh'}.`,
    `- Chia tài liệu thành tối đa ${ctx.maxUnits ?? MAX_UNITS} chương theo đúng trình tự của tài liệu; mỗi chương 1–8 node.`,
    `- Mỗi node là một bài học 3–5 phút, khai chunkIds là các id thật có trong danh sách bên dưới.`,
    `- guidebookMd: bí kíp đầu chương, 3–8 gạch đầu dòng ngắn nêu ý chính. Sau mỗi ý ghi [n], n là`,
    `  vị trí (bắt đầu từ 1) của chunk trong danh sách chunk của chương (các chunkIds của mọi node`,
    `  trong chương, bỏ trùng, theo thứ tự xuất hiện).`,
    `- concepts: tối đa 15 thuật ngữ cốt lõi của chương { term, definition, chunkId }, không trùng nhau.`,
    `- BAO PHỦ: mọi chunk có nội dung học được phải thuộc ít nhất một node. Mỗi mục lớn`,
    `  (phần đầu của heading path) phải có ít nhất một node. Không bỏ sót mục nào.`,
    `- Mục quá nhỏ thì gộp với mục kề bên trong cùng một node, không tách thành bài riêng.`,
    `- Bỏ qua được: mục lục, lời nói đầu, tài liệu tham khảo, trang bìa.`,
  ];
  if (ctx.previousError) {
    lines.push(``, `LẦN TRƯỚC LỖI — SỬA LẠI:`, ctx.previousError);
  }
  lines.push(
    ``,
    `DANH SÁCH CHUNK (heading path + ${OUTLINE_PREVIEW_CHARS} ký tự đầu):`,
    ...ctx.chunks.map(
      // Mỗi chunk đúng một dòng: preview có thể chứa xuống dòng (dòng heading, đoạn văn).
      (c) =>
        `- id=${c.id} | heading=${c.headingPath || '(không có)'} | preview=${c.preview.replace(/\s+/g, ' ').trim()}`,
    ),
    ``,
    `Trả về JSON khớp schema: { courseTitle, language, units: [{ title, guidebookMd, concepts: [{ term, definition, chunkId }], nodes: [{ title, description, chunkIds }] }] }`,
  );
  return lines.join('\n');
}

/** Tỷ lệ chunk không thuộc node nào mà vẫn chấp nhận được (mục lục, lời nói đầu…). */
export const OUTLINE_MAX_UNCOVERED_RATIO = 0.25;

export interface OutlineCoverage {
  uncoveredIds: string[];
  /** Heading path của các chunk bị sót, không trùng lặp, theo thứ tự tài liệu. */
  uncoveredHeadings: string[];
  ratio: number;
}

/** Outline bỏ sót những chunk nào — hàm thuần, worker dùng để yêu cầu lập lại. */
export function outlineCoverage(
  outline: Pick<OutlineOutputT, 'nodes'>,
  chunks: ReadonlyArray<{ id: string; headingPath: string }>,
): OutlineCoverage {
  const covered = new Set(outline.nodes.flatMap((n) => n.chunkIds));
  const missing = chunks.filter((c) => !covered.has(c.id));
  return {
    uncoveredIds: missing.map((c) => c.id),
    uncoveredHeadings: [...new Set(missing.map((c) => c.headingPath).filter(Boolean))],
    ratio: chunks.length === 0 ? 0 : missing.length / chunks.length,
  };
}

/** Phản hồi gửi lại model khi outline sót quá nhiều. */
export function coverageFeedback(coverage: OutlineCoverage): string {
  const where =
    coverage.uncoveredHeadings.length > 0
      ? `Các mục bị sót: ${coverage.uncoveredHeadings.slice(0, 15).join('; ')}.`
      : `Các chunk bị sót: ${coverage.uncoveredIds.slice(0, 30).join(', ')}.`;
  return (
    `Outline bỏ sót ${Math.round(coverage.ratio * 100)}% chunk của tài liệu. ${where} ` +
    `Thêm node cho các mục này hoặc gắn chunk vào node phù hợp.`
  );
}

export type { OutlineNodeOutputT };

/** Khoá chống trùng thuật ngữ: thường, NFC, gộp khoảng trắng, bỏ dấu câu đầu/cuối. */
export function termKey(term: string): string {
  return term
    .normalize('NFC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[\p{P}\s]+|[\p{P}\s]+$/gu, '');
}

/** Chunk của chương: hợp chunkIds của các bài, bỏ trùng, giữ thứ tự — gốc đánh số [n] của bí kíp. */
export function unitChunkIds(unit: Pick<UnitOutputT, 'nodes'>): string[] {
  return [...new Set(unit.nodes.flatMap((n) => n.chunkIds))];
}

/** Lỗi nghiệp vụ của outline theo chương (schema đã qua zod). Rỗng = hợp lệ. */
export function unitOutlineErrors(
  outline: UnitOutlineOutputT,
  availableChunkIds: ReadonlySet<string>,
): string[] {
  const errors: string[] = [];
  outline.units.forEach((u, i) => {
    const where = `Chương ${i + 1} ("${u.title}")`;
    for (const n of u.nodes)
      for (const id of n.chunkIds)
        if (!availableChunkIds.has(id))
          errors.push(`${where}: bài "${n.title}" dùng chunkId không tồn tại ${id}.`);
    const seen = new Set<string>();
    for (const c of u.concepts) {
      if (!availableChunkIds.has(c.chunkId))
        errors.push(`${where}: khái niệm "${c.term}" dùng chunkId không tồn tại ${c.chunkId}.`);
      const key = termKey(c.term);
      if (seen.has(key)) errors.push(`${where}: khái niệm "${c.term}" bị trùng.`);
      seen.add(key);
    }
    for (const e of citationErrors(u.guidebookMd, unitChunkIds(u).length))
      errors.push(`${where} (bí kíp): ${e}`);
  });
  return errors;
}

/**
 * Chia chunk thành các lượt gọi outline ≤ maxChars (spec E1). Gom theo heading cấp 1 để không cắt
 * ngang một phần; phần quá lớn hoặc chunk không heading thì cắt theo kích thước. Giữ thứ tự.
 */
export function batchOutlineChunks<T extends { headingPath: string; preview: string }>(
  chunks: T[],
  maxChars: number,
): T[][] {
  const size = (c: T) => c.preview.length + c.headingPath.length;
  const groups: T[][] = [];
  for (const c of chunks) {
    const top = c.headingPath.split(' > ')[0]!.trim();
    const last = groups.at(-1);
    const lastTop = last?.[0]?.headingPath.split(' > ')[0]!.trim();
    if (last && top && top === lastTop) last.push(c);
    else groups.push([c]);
  }
  const batches: T[][] = [];
  let cur: T[] = [];
  let curSize = 0;
  const flush = () => {
    if (cur.length) batches.push(cur);
    cur = [];
    curSize = 0;
  };
  for (const g of groups) {
    const gSize = g.reduce((s, c) => s + size(c), 0);
    if (gSize <= maxChars) {
      if (curSize + gSize > maxChars) flush();
      cur.push(...g);
      curSize += gSize;
      continue;
    }
    flush();
    for (const c of g) {
      if (curSize + size(c) > maxChars) flush();
      cur.push(c);
      curSize += size(c);
    }
    flush();
  }
  flush();
  return batches;
}
