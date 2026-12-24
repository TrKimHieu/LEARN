import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Không dùng viền màu chỉ một cạnh để nhấn mạnh khối (trích dẫn, bảng kết quả, mục đang chọn):
 * dùng nền nhạt bo góc. Đường kẻ mảnh ≤ 1 để ngăn cách thì được.
 */
const SRC = join(__dirname, '../..');
/** Không phải viền nhấn: đuôi bong bóng thoại, đường nối lộ trình, vạch ngăn hai nút trong một khối. */
const OK = [
  'features/exercises/components/question-stage.tsx:Left',
  'features/exercises/components/question-stage.tsx:Bottom',
  'features/learning/components/lesson-path.tsx:Left',
  'features/home/components/unit-banner.tsx:Left',
];

it('không có viền dày một cạnh', () => {
  const found = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.tsx') && !f.includes('__tests__'))
    .flatMap((f) =>
      [
        ...readFileSync(join(SRC, f), 'utf8').matchAll(
          /border(Top|Bottom|Left|Right|Start|End)Width: ([2-9])/g,
        ),
      ].map((m) => `${f.replace(/\\/g, '/')}:${m[1]}`),
    );
  // Mỗi ngoại lệ chỉ được dùng một lần.
  expect(found.sort()).toEqual([...OK].sort());
});
