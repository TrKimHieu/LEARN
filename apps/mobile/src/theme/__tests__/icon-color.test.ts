import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Màu icon: tối như chữ là mặc định. Xanh thương hiệu chỉ cho mục đang chọn/đang bật
 * (`on ? p.primary : …`). Đúng, xong: `ok`; sai, lỗi: `bad`; lửa: `flameIcon`; xu: `coinIcon`.
 */
const SRC = join(__dirname, '../..');
/** Icon đứng cạnh chữ cùng màu xanh, hoặc chỉ hiện khi mục đang được chọn. */
const BLUE_OK = [
  'features/import/components/upload-files.tsx:upload',
  'features/home/components/course-switcher.tsx:check',
  'components/ui/choice-list.tsx:check',
];

const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter(
  (f) => f.endsWith('.tsx') && !f.includes('__tests__'),
);
const icons = files.flatMap((f) => {
  const text = readFileSync(join(SRC, f), 'utf8');
  return [...text.matchAll(/<Icon\s[^>]*?\/>/g)].map(([tag]) => ({
    file: relative(SRC, join(SRC, f)).replace(/\\/g, '/'),
    name: /name=(?:"([^"]+)"|\{)/.exec(tag)?.[1] ?? '?',
    color: /color=\{([^}]*)\}/.exec(tag)?.[1] ?? '',
  }));
});

it('đọc được các icon trong app', () => expect(icons.length).toBeGreaterThan(40));

it('không tô xanh icon thường', () => {
  const blue = icons.filter((i) => i.color === 'p.primary').map((i) => `${i.file}:${i.name}`);
  expect(blue.filter((b) => !BLUE_OK.includes(b))).toEqual([]);
});

it.each([
  ['flame', 'p.flameIcon'],
  ['coins', 'p.coinIcon'],
  ['circle-check', 'p.ok'],
  ['book-check', 'p.ok'],
])('icon %s mọi nơi một màu', (name, color) => {
  const used = icons.filter((i) => i.name === name);
  expect(used.length).toBeGreaterThan(0);
  expect(
    used.filter((i) => i.color !== color && i.color !== `lit ? ${color} : p.lineStrong`),
  ).toEqual([]);
});
