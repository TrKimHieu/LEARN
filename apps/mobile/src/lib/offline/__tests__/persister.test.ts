import { memoryKv } from '@/lib/db/stores';
import { CONTRACTS_HASH } from '@/contracts';
import {
  PERSIST_MAX_AGE,
  createKvPersister,
  persistBuster,
  shouldPersistQuery,
} from '../persister';

jest.mock('@/lib/server-meta', () => ({ APP_VERSION: '1.2.3' }));

const client = {
  timestamp: 123,
  buster: 'b',
  clientState: { mutations: [], queries: [] },
};

describe('createKvPersister', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('persist rồi restore trả lại đúng object', async () => {
    const p = createKvPersister(memoryKv());
    await p.persistClient(client);
    await p.flush();
    expect(await p.restoreClient()).toEqual(client);
  });

  it('cache đổi dồn dập: mỗi giây chỉ ghi máy một lần, giữ bản mới nhất', async () => {
    const kv = memoryKv();
    const set = jest.spyOn(kv, 'set');
    const p = createKvPersister(kv);
    for (let i = 0; i < 30; i++) await p.persistClient({ ...client, timestamp: i });
    expect(set).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1000);
    expect(set).toHaveBeenCalledTimes(1);
    expect((await p.restoreClient())?.timestamp).toBe(29);
  });

  it('flush ghi ngay phần đang chờ, không ghi lại lần nữa', async () => {
    const kv = memoryKv();
    const set = jest.spyOn(kv, 'set');
    const p = createKvPersister(kv);
    await p.persistClient(client);
    await p.flush();
    await p.flush();
    await jest.advanceTimersByTimeAsync(2000);
    expect(set).toHaveBeenCalledTimes(1);
  });

  it('removeClient xoá key và bỏ phần đang chờ', async () => {
    const kv = memoryKv();
    const p = createKvPersister(kv, 'k');
    await p.persistClient(client);
    await p.flush();
    expect(await kv.get('k')).not.toBeNull();
    await p.persistClient(client);
    await p.removeClient();
    await jest.advanceTimersByTimeAsync(2000);
    expect(await kv.get('k')).toBeNull();
    expect(await p.restoreClient()).toBeUndefined();
  });

  it('restore chuỗi hỏng JSON trả undefined', async () => {
    const kv = memoryKv();
    await kv.set('rq-cache', '{not json');
    expect(await createKvPersister(kv).restoreClient()).toBeUndefined();
  });
});

describe('shouldPersistQuery', () => {
  it('chặn meta, admin và lỗi; nhận success', () => {
    expect(shouldPersistQuery({ queryKey: ['meta'], state: { status: 'success' } })).toBe(false);
    expect(shouldPersistQuery({ queryKey: ['admin', 'x'], state: { status: 'success' } })).toBe(
      false,
    );
    expect(shouldPersistQuery({ queryKey: ['courses'], state: { status: 'error' } })).toBe(false);
    expect(shouldPersistQuery({ queryKey: ['courses'], state: { status: 'success' } })).toBe(true);
  });
});

describe('hằng', () => {
  it('maxAge 7 ngày, buster = hash:version', () => {
    expect(PERSIST_MAX_AGE).toBe(7 * 24 * 60 * 60 * 1000);
    expect(persistBuster()).toBe(`${CONTRACTS_HASH}:1.2.3`);
  });
});
