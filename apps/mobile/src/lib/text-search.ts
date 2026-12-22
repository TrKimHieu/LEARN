/** Bỏ dấu tiếng Việt và hoa thường: gõ "sinh hoc" vẫn ra "Sinh học". */
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();

/** Mọi từ trong `query` đều có trong `text`, không cần đúng thứ tự. */
export function matchesSearch(text: string, query: string): boolean {
  const hay = fold(text);
  return fold(query)
    .split(/\s+/)
    .every((word) => hay.includes(word));
}
