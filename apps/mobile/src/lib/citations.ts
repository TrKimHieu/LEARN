import type { LessonSource } from '@/contracts';

/** Trích dẫn `[n]` (n từ 1, theo thứ tự nguồn của bài) — cùng quy ước validator `packages/ai`. Không phải link `[n](url)`. */
const CITE_RE = /\[(\d{1,3})\](?!\()/g;

/** Tách chữ thành đoạn thường và số trích dẫn. */
export function citeParts(text: string): Array<string | number> {
  const out: Array<string | number> = [];
  let last = 0;
  for (const m of text.matchAll(CITE_RE)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(Number(m[1]));
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Nguồn theo thứ tự `sourceChunkIds` kèm số `[n]`; API có thể bỏ đoạn đã xoá hoặc đổi thứ tự. */
export function orderedSources(list: LessonSource[], sourceChunkIds: string[]) {
  return sourceChunkIds.flatMap((id, i) => {
    const source = list.find((x) => x.chunkId === id);
    return source ? [{ source, n: i + 1 }] : [];
  });
}
