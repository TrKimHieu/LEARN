import { newId, type Prisma } from '@learn/db';
import { termKey, unitChunkIds, type UnitOutlineOutputT } from '@learn/ai';

/** Số chương sinh nền ngay sau chương đầu (spec §4 1.1 ⚙). */
export const BACKGROUND_UNITS = 2;

/**
 * Outline theo chương → dòng Unit (PENDING, kèm kế hoạch bài) và Concept. Hàm thuần.
 * Khái niệm trùng `termKey` trong cả khoá chỉ giữ lần đầu — `@@unique([courseId, termKey])`.
 */
export function unitRowsFromOutline(
  courseId: string,
  outline: UnitOutlineOutputT,
  startIndex: number,
): { units: Prisma.UnitCreateManyInput[]; concepts: Prisma.ConceptCreateManyInput[] } {
  const units: Prisma.UnitCreateManyInput[] = [];
  const concepts: Prisma.ConceptCreateManyInput[] = [];
  const seen = new Set<string>();
  outline.units.forEach((u, i) => {
    const id = newId();
    units.push({
      id,
      courseId,
      orderIndex: startIndex + i,
      title: u.title,
      guidebookMd: u.guidebookMd,
      status: 'PENDING',
      sourceChunkIds: unitChunkIds(u),
      plan: u.nodes as Prisma.InputJsonValue,
    });
    for (const c of u.concepts) {
      const key = termKey(c.term);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      concepts.push({
        id: newId(),
        courseId,
        unitId: id,
        term: c.term.trim(),
        termKey: key,
        definition: c.definition,
        sourceChunkId: c.chunkId,
      });
    }
  });
  return { units, concepts };
}

/** Sinh lại khoá học: bỏ mọi tài liệu đã có chương (chunk nằm trong sourceChunkIds của chương cũ), tránh chương trùng. */
export function chunksNotYetCovered<T extends { id: string; documentId: string }>(
  chunks: T[],
  unitChunkIds: string[][],
): T[] {
  const covered = new Set(unitChunkIds.flat());
  const doneDocs = new Set(chunks.filter((c) => covered.has(c.id)).map((c) => c.documentId));
  return chunks.filter((c) => !doneDocs.has(c.documentId));
}
