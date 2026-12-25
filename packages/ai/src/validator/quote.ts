interface Token {
  text: string;
  start: number;
  end: number;
}

/** Từ và số của văn bản, bỏ dấu thanh và hoa thường, kèm vị trí trong bản gốc. */
function tokens(s: string): Token[] {
  return [...s.matchAll(/[\p{L}\p{N}\p{M}]+/gu)].map((m) => ({
    text: m[0].normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase(),
    start: m.index,
    end: m.index + m[0].length,
  }));
}

/** Ngắn hơn mức này thì câu trích không chứng minh được gì. */
const MIN_QUOTE_WORDS = 3;
const MAX_QUOTE_CHARS = 500;

/**
 * Tìm câu mô hình trích trong nguồn và trả lại đúng chữ của NGUỒN, không phải chữ mô hình chép.
 * So theo chuỗi từ liền nhau, nên khác dấu, hoa thường, khoảng trắng, dấu câu hay ký hiệu Markdown
 * vẫn khớp (và dấu `**`, `#` bị bỏ khi hiển thị); thêm, bớt hoặc đổi một từ thì không khớp và trả `null`.
 */
export function locateQuote(source: string, quote: string): string | null {
  const wanted = tokens(quote).map((t) => t.text);
  if (wanted.length < MIN_QUOTE_WORDS) return null;
  const have = tokens(source);
  const at = ` ${have.map((t) => t.text).join(' ')} `.indexOf(` ${wanted.join(' ')} `);
  if (at < 0) return null;
  let from = 0;
  for (let pos = 0; pos < at; pos += have[from]!.text.length + 1, from++);
  const last = have[from + wanted.length - 1]!;
  const tail = /^[.!?…)"”»%]+/.exec(source.slice(last.end))?.[0].length ?? 0;
  return source
    .slice(have[from]!.start, last.end + tail)
    .replace(/\*\*|^#+\s*/gm, '')
    .replace(/\s+/g, ' ')
    .slice(0, MAX_QUOTE_CHARS);
}
