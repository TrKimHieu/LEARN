import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create } from 'react-test-renderer';
import { useLesson } from '../learning-api';

/**
 * TEST RESPONSE CŨ VỀ SAU (stale response / race condition)
 *
 * Tình huống: người dùng mở bài A (mạng chậm), chưa kịp xong đã chuyển sang bài B (mạng nhanh).
 * B về trước, A về sau. Lỗi kinh điển: màn hình đang ở bài B nhưng lại hiện nội dung bài A.
 *
 * App chống lỗi này nhờ queryKey chứa `lessonId` (xem useLesson): mỗi bài có một ngăn cache riêng,
 * kết quả của A chỉ rơi vào ngăn của A, không đè lên B.
 *
 * Cách làm: giả `apiFetch` bằng các Promise ta tự quyết lúc nào resolve (deferred).
 */

const mockApiFetch = jest.fn();
jest.mock('@/lib/api-client', () => ({ apiFetch: (...a: unknown[]) => mockApiFetch(...a) }));

/** Promise mà ta tự bấm "xong" bằng resolve(): mô phỏng response về muộn hay sớm tuỳ ý. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((res) => (resolve = res));
  return { promise, resolve };
}

/** React Query báo cập nhật qua setTimeout; chờ một nhịp (trong act) để giao diện kịp vẽ lại. */
const flush = () => act(async () => new Promise<void>((res) => setTimeout(res, 20)));

/** Component thử: chỉ hiện tiêu đề bài đang xem. */
const seen: { title?: string } = {};
function Probe({ lessonId }: { lessonId: string }) {
  const q = useLesson('c1', lessonId);
  const title = (q.data as { title?: string } | undefined)?.title;
  useEffect(() => {
    seen.title = title;
  });
  return null;
}

it('response bài A về SAU bài B thì màn hình vẫn hiện bài B', async () => {
  const a = deferred<{ title: string }>();
  const b = deferred<{ title: string }>();
  mockApiFetch.mockImplementation((path: string) =>
    path.endsWith('/lessons/A') ? a.promise : b.promise,
  );

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  seen.title = undefined;
  const tree = (id: string) => (
    <QueryClientProvider client={client}>
      <Probe lessonId={id} />
    </QueryClientProvider>
  );

  // 1) Mở bài A (chưa có kết quả), 2) chuyển sang bài B.
  let r!: ReturnType<typeof create>;
  await act(async () => {
    r = create(tree('A'));
  });
  await act(async () => {
    r.update(tree('B'));
  });

  // 3) B về trước, rồi 4) A (cũ) về sau.
  await act(async () => b.resolve({ title: 'Bài B' }));
  await flush();
  await act(async () => a.resolve({ title: 'Bài A' }));
  await flush();

  expect(seen.title).toBe('Bài B'); // không bị A đè
  // Quay lại bài A: dữ liệu A vẫn nằm đúng ngăn của nó, không mất.
  await act(async () => r.update(tree('A')));
  await flush();
  expect(seen.title).toBe('Bài A');

  act(() => r.unmount());
  client.clear();
});
