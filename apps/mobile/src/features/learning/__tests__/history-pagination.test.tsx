import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create } from 'react-test-renderer';
import { useProgressHistoryPages } from '../learning-api';

/**
 * TEST PHÂN TRANG LỊCH SỬ (LRN-10): trang 1 không có cursor; "Xem thêm" gửi cursor của trang trước
 * (đã mã hoá URL) và NỐI thêm trang mới; hết trang (nextCursor = null) thì không còn trang kế.
 */

const mockApiFetch = jest.fn();
jest.mock('@/lib/api-client', () => ({ apiFetch: (...a: unknown[]) => mockApiFetch(...a) }));

const flush = () => act(async () => new Promise<void>((res) => setTimeout(res, 20)));
type Hook = ReturnType<typeof useProgressHistoryPages>;
const live: { current?: Hook } = {};
function Probe() {
  const hook = useProgressHistoryPages(2);
  useEffect(() => {
    live.current = hook;
  });
  return null;
}

beforeEach(() => mockApiFetch.mockReset());

it('nối trang theo cursor, mã hoá cursor, và dừng khi hết trang', async () => {
  mockApiFetch
    .mockResolvedValueOnce({ items: [{ id: 'a' }, { id: 'b' }], nextCursor: 'cur 1&x' })
    .mockResolvedValueOnce({ items: [{ id: 'c' }], nextCursor: null });
  const client = new QueryClient();
  let r!: ReturnType<typeof create>;
  await act(async () => {
    r = create(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>,
    );
  });
  await flush();

  expect(mockApiFetch).toHaveBeenNthCalledWith(1, '/api/v1/progress/history?limit=2', expect.anything());
  expect(live.current!.hasNextPage).toBe(true);

  await act(async () => void live.current!.fetchNextPage());
  await flush();

  expect(mockApiFetch).toHaveBeenNthCalledWith(2, '/api/v1/progress/history?limit=2&cursor=cur%201%26x', expect.anything());
  const ids = live.current!.data!.pages.flatMap((p) => (p as { items: { id: string }[] }).items.map((i) => i.id));
  expect(ids).toEqual(['a', 'b', 'c']); // nối đúng thứ tự, không trùng
  expect(live.current!.hasNextPage).toBe(false); // hết trang

  act(() => r.unmount());
  client.clear();
});

it('trang kế bị lỗi: giữ nguyên trang đã có và vẫn thử lại được', async () => {
  mockApiFetch
    .mockResolvedValueOnce({ items: [{ id: 'a' }], nextCursor: 'c1' })
    .mockRejectedValueOnce(new Error('mất mạng'));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  let r!: ReturnType<typeof create>;
  await act(async () => {
    r = create(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>,
    );
  });
  await flush();
  await act(async () => void live.current!.fetchNextPage());
  await flush();

  expect(mockApiFetch).toHaveBeenCalledTimes(2);
  expect(live.current!.data!.pages).toHaveLength(1); // trang 1 còn nguyên
  expect(live.current!.hasNextPage).toBe(true); // vẫn bấm "Xem thêm" thử lại được
  act(() => r.unmount());
  client.clear();
});
