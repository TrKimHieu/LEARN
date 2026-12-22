import { z } from 'zod';

/** Thuật ngữ AI rút ra cùng dàn ý (spec §4 1.3). */
export const conceptSchema = z.object({
  id: z.string(),
  term: z.string(),
  definition: z.string(),
  aliases: z.array(z.string()),
  unitId: z.string().nullable(),
  unitTitle: z.string().nullable(),
});
export const conceptListSchema = z.object({ concepts: z.array(conceptSchema) });
/** `added`: số thẻ mới; gọi lại chỉ thêm thuật ngữ chưa có trong bộ. */
export const conceptDeckResultSchema = z.object({ deckId: z.string(), added: z.number().int() });

export type Concept = z.infer<typeof conceptSchema>;
export type ConceptList = z.infer<typeof conceptListSchema>;
export type ConceptDeckResult = z.infer<typeof conceptDeckResultSchema>;

export interface TermMatch<T> {
  start: number;
  end: number;
  concept: T;
}

const isWordChar = (ch: string | undefined): boolean => !!ch && /[\p{L}\p{N}]/u.test(ch);

/**
 * Vị trí các thuật ngữ trong `text` (khớp trọn từ, không phân biệt hoa thường), không chồng nhau và
 * ưu tiên thuật ngữ dài. Dùng cho gạch chân gợi ý ở client và thống kê thuật ngữ hay sai ở API.
 */
export function findTerms<T extends { term: string; aliases: string[] }>(
  text: string,
  concepts: readonly T[],
): TermMatch<T>[] {
  const hay = text.toLowerCase();
  const names = concepts
    .flatMap((concept) => [concept.term, ...concept.aliases].map((name) => ({ name, concept })))
    .map((x) => ({ ...x, name: x.name.trim().toLowerCase() }))
    .filter((x) => x.name.length >= 2)
    .sort((a, b) => b.name.length - a.name.length);
  const out: TermMatch<T>[] = [];
  for (const { name, concept } of names) {
    for (let i = hay.indexOf(name); i !== -1; i = hay.indexOf(name, i + name.length)) {
      const end = i + name.length;
      if (isWordChar(hay[i - 1]) || isWordChar(hay[end])) continue;
      if (out.some((m) => i < m.end && end > m.start)) continue;
      out.push({ start: i, end, concept });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}
