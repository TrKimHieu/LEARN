import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { useLesson } from '../learning-api';

/**
 * TEST RESPONSE CŨ VỀ SAU (stale response / race condition)
 *
 * Tình huống: người dùng mở bài A (mạng chậm), chưa kịp xong đã chuyển sang bài B (mạng nhanh).
 * B về trước, A về sau. Lỗi kinh điển: màn hình đang ở bài B nhưng lại hiện nội dung bài A.
 *
 * App chống lỗi này bằng hai lớp: queryKey chứa `lessonId` nên mỗi bài có một ngăn cache riêng, và
 * request của bài đã rời bị huỷ. `apiFetch` giả ở đây CỐ Ý không nghe tín hiệu huỷ, để chứng minh
 * kết quả cũ dù vẫn về cũng không đè lên bài đang xem.
 */

type Call = { signal?: AbortSignal };
const mockApiFetch = jest.fn();
jest.mock('@/lib/api-client', () => ({ apiFetch: (...a: unknown[]) => mockApiFetch(...a) }));

/** Promise mà ta tự bấm "xong" bằng resolve(): mô phỏng response về muộn hay sớm tuỳ ý. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((res) => (resolve = res));
  return { promise, resolve };
}

function Lesson({ lessonId }: { lessonId: string }) {
  const { data } = useLesson('c1', lessonId);
  return <Text>{(data as { title?: string } | undefined)?.title ?? 'Đang tải'}</Text>;
}

let client: QueryClient;
const tree = (id: string) => (
  <QueryClientProvider client={client}>
    <Lesson lessonId={id} />
  </QueryClientProvider>
);
beforeEach(() => {
  mockApiFetch.mockReset();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => client.clear());

it('response bài A về SAU bài B thì màn hình vẫn hiện bài B', async () => {
  const a = deferred<{ title: string }>();
  const b = deferred<{ title: string }>();
  mockApiFetch.mockImplementation((path: string) =>
    path.endsWith('/lessons/A') ? a.promise : b.promise,
  );

  await render(tree('A'));
  expect(screen.getByText('Đang tải')).toBeOnTheScreen();
  await screen.rerender(tree('B'));

  await act(async () => b.resolve({ title: 'Bài B' }));
  expect(await screen.findByText('Bài B')).toBeOnTheScreen();
  await act(async () => a.resolve({ title: 'Bài A' }));
  expect(screen.getByText('Bài B')).toBeOnTheScreen(); // không bị A đè
  expect(screen.queryByText('Bài A')).not.toBeOnTheScreen();
});

it('rời màn khi đang tải thì request bị huỷ', async () => {
  mockApiFetch.mockReturnValue(new Promise(() => undefined));
  await render(tree('A'));
  const { signal } = mockApiFetch.mock.calls[0]![1] as Call;
  expect(signal?.aborted).toBe(false);
  await screen.unmount();
  expect(signal?.aborted).toBe(true);
});
