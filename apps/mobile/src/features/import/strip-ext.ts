/** Tên khoá gợi ý từ tên tệp: bỏ đuôi cuối cùng (`a.b.pdf` → `a.b`), bỏ khoảng trắng hai đầu. */
export function stripExt(filename: string): string {
  return filename
    .trim()
    .replace(/\.[^./\\]*$/, '')
    .trim();
}
