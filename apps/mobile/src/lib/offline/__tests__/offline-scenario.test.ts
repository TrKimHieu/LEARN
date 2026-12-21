import { ApiClientError } from '@/lib/api-client';
import { memoryOutbox } from '@/lib/db/stores';
import { enqueue, flushOutbox, queueOrSend, setOutboxSink } from '../outbox';

/**
 * KỊCH BẢN MẤT MẠNG RỒI CÓ MẠNG LẠI (end-to-end ở mức logic, không cần máy thật)
 *
 * Câu chuyện: người học nộp bài khi đang mất mạng → app xếp bài nộp vào hàng chờ (outbox) →
 * vẫn mất mạng thì hàng chờ giữ nguyên → có mạng lại thì gửi ĐÚNG 1 lần, kèm Idempotency-Key
 * giống lần nộp đầu để server không ghi trùng.
 *
 * Các test đơn lẻ trong outbox.test.ts kiểm từng hàm; file này nối các hàm lại thành cả kịch bản.
 */

jest.mock('expo-crypto', () => ({ randomUUID: () => 'uuid-fallback' }));

const SUBMIT = '/api/v1/lessons/l1/exercise/submit';
const networkDown = () => new ApiClientError(0, 'NETWORK', 'Không kết nối được máy chủ.');

afterEach(() => setOutboxSink(null));

it('nộp lúc offline → xếp hàng → online thì gửi đúng 1 lần với key cũ', async () => {
  const store = memoryOutbox();
  setOutboxSink(async (r) => {
    await enqueue(store, r);
  });

  // 1) Nộp bài khi mất mạng: sendNow ném lỗi mạng → queueOrSend xếp vào hàng chờ, KHÔNG ném lỗi.
  const KEY = 'key-lan-nop-dau';
  const result = await queueOrSend(
    { method: 'POST', path: SUBMIT, body: { answer: 'B' }, eventId: KEY },
    () => Promise.reject(networkDown()),
  );
  expect(result).toBeUndefined();
  expect(await store.count()).toBe(1);

  // 2) Vẫn mất mạng khi đồng bộ: mục phải còn nguyên để thử lại sau, không bị mất bài nộp.
  const send = jest.fn<Promise<void>, [{ eventId: string; path: string; body: string | null }]>();
  send.mockRejectedValueOnce(networkDown());
  expect(await flushOutbox(store, send)).toMatchObject({ sent: 0, remaining: 1 });

  // 3) Có mạng lại: gửi thành công, hàng chờ rỗng.
  send.mockResolvedValue(undefined);
  expect(await flushOutbox(store, send)).toEqual({ sent: 1, dropped: 0, remaining: 0 });

  // 4) Lần gửi thành công dùng đúng key của lần nộp đầu (server nhờ đó không ghi trùng).
  expect(send).toHaveBeenLastCalledWith(expect.objectContaining({ eventId: KEY, path: SUBMIT }));

  // 5) Đồng bộ thêm lần nữa: không còn gì để gửi → không gửi lặp.
  send.mockClear();
  expect(await flushOutbox(store, send)).toEqual({ sent: 0, dropped: 0, remaining: 0 });
  expect(send).not.toHaveBeenCalled();
});

it('hai lần đồng bộ cùng lúc (vd. mạng chớp tắt) vẫn chỉ gửi mỗi mục 1 lần', async () => {
  const store = memoryOutbox();
  await enqueue(store, { method: 'POST', path: SUBMIT, eventId: 'k1' });

  const send = jest.fn().mockResolvedValue(undefined);
  const [a, b] = await Promise.all([flushOutbox(store, send), flushOutbox(store, send)]);

  expect(send).toHaveBeenCalledTimes(1);
  expect(a).toEqual(b); // lần gọi thứ hai dùng chung kết quả của lần đang chạy
});
