import * as TaskManager from 'expo-task-manager';
import { ApiClientError, apiFetch, readRefreshToken } from '@/lib/api-client';
import { openAccountDb } from '@/lib/db/sqlite';
import { memoryOutbox } from '@/lib/db/stores';
import { readLastUser } from '@/lib/last-user';
import { headlessDone, runBackgroundSync, setLiveFlush, SYNC_TASK } from '../background-sync';
import { enqueue } from '../outbox';

/** ĐỒNG BỘ NỀN (C-01): hệ điều hành gọi task khi app đang đóng hoặc nằm dưới nền. */

jest.mock('expo-crypto', () => ({ randomUUID: () => 'uuid' }));
jest.mock('@/lib/api-client', () => ({
  ...jest.requireActual('@/lib/api-client'),
  apiFetch: jest.fn(),
  readRefreshToken: jest.fn(),
}));
jest.mock('@/lib/last-user', () => ({ readLastUser: jest.fn() }));
jest.mock('@/lib/db/sqlite', () => ({ openAccountDb: jest.fn() }));

const SUBMIT = '/api/v1/lessons/l1/exercise/submit';
// Task đăng ký một lần lúc nạp module, trước khi `clearAllMocks` xoá dấu vết.
const [taskName, task] = jest.mocked(TaskManager.defineTask).mock.calls[0]!;
const runTask = () => task({ data: undefined, error: null, executionInfo: {} as never });
const close = jest.fn(async () => undefined);
let outbox: ReturnType<typeof memoryOutbox>;

beforeEach(async () => {
  jest.clearAllMocks();
  outbox = memoryOutbox();
  await enqueue(outbox, { method: 'POST', path: SUBMIT, body: { answer: 'B' }, eventId: 'k1' });
  jest.mocked(openAccountDb).mockResolvedValue({ outbox, close } as never);
  jest.mocked(readLastUser).mockResolvedValue({ id: 'uA' } as never);
  jest.mocked(readRefreshToken).mockResolvedValue('token');
  jest.mocked(apiFetch).mockResolvedValue(undefined);
});
afterEach(() => setLiveFlush(null));

it('app đang đóng: mở DB của tài khoản gần nhất, gửi bài với key cũ, đóng DB', async () => {
  expect(taskName).toBe(SYNC_TASK);
  expect(await runTask()).toBe(1);
  expect(openAccountDb).toHaveBeenCalledWith(expect.stringContaining('uA'));
  expect(apiFetch).toHaveBeenCalledTimes(1);
  expect(apiFetch).toHaveBeenCalledWith(SUBMIT, {
    method: 'POST',
    body: { answer: 'B' },
    headers: { 'Idempotency-Key': 'k1' },
  });
  expect(await outbox.count()).toBe(0);
  expect(close).toHaveBeenCalledTimes(1);
});

it('mất mạng hoặc hết phiên: giữ nguyên bài trong hàng chờ', async () => {
  for (const status of [0, 401]) {
    jest.mocked(apiFetch).mockRejectedValueOnce(new ApiClientError(status, undefined, 'x'));
    await runBackgroundSync();
    expect(await outbox.count()).toBe(1);
  }
  expect(close).toHaveBeenCalledTimes(2);
});

it('đã đăng xuất: không mở DB, không gửi gì', async () => {
  jest.mocked(readRefreshToken).mockResolvedValue(null);
  await runBackgroundSync();
  jest.mocked(readLastUser).mockResolvedValue(null);
  await runBackgroundSync();
  expect(openAccountDb).not.toHaveBeenCalled();
  expect(apiFetch).not.toHaveBeenCalled();
});

it('app còn sống dưới nền: dùng DB đang mở', async () => {
  const live = jest.fn(async () => undefined);
  setLiveFlush(live);
  await runBackgroundSync();
  expect(live).toHaveBeenCalledTimes(1);
  expect(openAccountDb).not.toHaveBeenCalled();
});

it('mở app giữa lúc đang gửi nền: chờ gửi xong mới tới lượt app', async () => {
  let finish!: () => void;
  jest.mocked(apiFetch).mockReturnValue(new Promise<void>((r) => (finish = r)) as never);
  const running = runBackgroundSync();
  let ready = false;
  const waiting = headlessDone().then(() => (ready = true));
  await new Promise((r) => setTimeout(r, 0));
  expect(ready).toBe(false);
  finish();
  await Promise.all([running, waiting]);
  expect(await outbox.count()).toBe(0);
});

it('không mở được DB: báo thất bại để hệ điều hành thử lại', async () => {
  jest.mocked(openAccountDb).mockRejectedValue(new Error('disk'));
  expect(await runTask()).toBe(2);
});
