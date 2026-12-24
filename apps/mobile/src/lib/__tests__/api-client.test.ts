/**
 * Luồng phiên đăng nhập của app (ADR 016): 401 → đổi refresh token trong SecureStore lấy phiên mới
 * → gửi lại request. Đây là chỗ dễ sai nhất: gửi cùng một refresh token hai lần bị server coi là
 * tái sử dụng và thu hồi CẢ family, người dùng bị đá ra.
 */
jest.mock('../config', () => ({ config: { apiUrl: 'http://api.test' } }));

let mockStored: string | null = null;
jest.mock('../token-store', () => ({
  readRefreshToken: jest.fn(async () => mockStored),
  writeRefreshToken: jest.fn(async (t: string | null) => {
    mockStored = t;
  }),
}));

import { apiFetch, refreshSession, setAccessToken, setSessionExpiredHandler } from '../api-client';
import { isServerDisconnected, setServerDisconnected } from '../server-connection';

type Handler = (url: string, init: RequestInit) => Promise<Response> | Response;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function mockFetch(handler: Handler) {
  const fn = jest.fn((url: string, init: RequestInit = {}) => Promise.resolve(handler(url, init)));
  globalThis.fetch = fn as unknown as typeof fetch;
  return fn;
}

const session = (n: number) => ({
  user: { id: 'u1', email: 'a@b.c' },
  accessToken: `access-${n}`,
  refreshToken: `refresh-token-number-${n}-xxxxxxxx`,
});

beforeEach(() => {
  mockStored = 'refresh-token-number-0-xxxxxxxx';
  setAccessToken('access-expired');
  setSessionExpiredHandler(null);
});

describe('apiFetch + refreshSession', () => {
  it('times out an unreachable API without deleting the saved session', async () => {
    jest.useFakeTimers();
    globalThis.fetch = jest.fn((_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
    })) as typeof fetch;
    try {
      const result = expect(apiFetch('/api/v1/health')).rejects.toMatchObject({ status: 0, code: 'NETWORK' });
      await jest.advanceTimersByTimeAsync(8_000);
      await result;
      expect(mockStored).toBe('refresh-token-number-0-xxxxxxxx');
    } finally { jest.useRealTimers(); }
  });
  it('việc nặng được chờ lâu hơn 8 giây (`timeoutMs`)', async () => {
    jest.useFakeTimers();
    globalThis.fetch = jest.fn((_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
    })) as typeof fetch;
    try {
      const failed = jest.fn();
      const result = apiFetch('/api/v1/health', { timeoutMs: 60_000 }).catch(failed);
      await jest.advanceTimersByTimeAsync(59_000);
      expect(failed).not.toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(1_000);
      await result;
      expect(failed).toHaveBeenCalled();
    } finally { jest.useRealTimers(); }
  });
  describe('người gọi huỷ request (rời màn)', () => {
    /** fetch treo cho tới khi bị huỷ, như mạng chậm. */
    const hang = () => {
      const fn = jest.fn(
        (_url: string, init: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            const stop = () => reject(new Error('aborted'));
            if (init.signal?.aborted) stop();
            else init.signal?.addEventListener('abort', stop);
          }),
      );
      globalThis.fetch = fn as unknown as typeof fetch;
      return fn;
    };
    beforeEach(() => setServerDisconnected(false));

    it('huỷ giữa chừng: dừng fetch, báo AbortError, không báo mất máy chủ', async () => {
      const fetchFn = hang();
      const caller = new AbortController();
      const result = apiFetch('/api/v1/workspace', { signal: caller.signal });
      caller.abort();
      await expect(result).rejects.toMatchObject({ name: 'AbortError' });
      expect(fetchFn.mock.calls[0]![1].signal?.aborted).toBe(true);
      expect(isServerDisconnected()).toBe(false);
    });

    it('đã huỷ từ trước: cũng báo AbortError', async () => {
      hang();
      const caller = new AbortController();
      caller.abort();
      await expect(apiFetch('/x', { signal: caller.signal })).rejects.toMatchObject({ name: 'AbortError' });
    });
  });

  it.each([
    [500, false], // máy chủ vẫn trả lời, chỉ một yêu cầu hỏng
    [502, true],
    [503, true],
    [504, true],
  ])('máy chủ trả %s: coi là mất kết nối = %s', async (status, down) => {
    setServerDisconnected(false);
    mockFetch(() => json(status, {}));
    await expect(apiFetch('/api/v1/meta')).rejects.toMatchObject({ status });
    expect(isServerDisconnected()).toBe(down);
    setServerDisconnected(false);
  });

  it('mọi request gửi header client native', async () => {
    const fetchFn = mockFetch(() => json(200, { ok: true }));
    await apiFetch('/api/v1/meta');
    const headers = fetchFn.mock.calls[0]![1]!.headers as Record<string, string>;
    expect(headers['x-learn-client']).toBe('native');
    expect(headers['Authorization']).toBe('Bearer access-expired');
  });

  it('gửi kèm header riêng (Idempotency-Key) nhưng không cho ghi đè header client', async () => {
    const fetchFn = mockFetch(() => json(200, { ok: true }));
    await apiFetch('/api/v1/meta', { headers: { 'Idempotency-Key': 'k1', 'x-learn-client': 'web' } });
    const headers = fetchFn.mock.calls[0]![1]!.headers as Record<string, string>;
    expect(headers['Idempotency-Key']).toBe('k1');
    expect(headers['x-learn-client']).toBe('native');
  });

  it('nhiều request cùng dính 401 chỉ gây MỘT lượt refresh, rồi đều thành công', async () => {
    let refreshCalls = 0;
    const fetchFn = mockFetch((url, init) => {
      if (url.endsWith('/auth/refresh')) {
        refreshCalls++;
        expect(JSON.parse(String(init.body))).toEqual({ refreshToken: 'refresh-token-number-0-xxxxxxxx' });
        return json(201, session(1));
      }
      const auth = (init.headers as Record<string, string>)['Authorization'];
      return auth === 'Bearer access-1' ? json(200, { url }) : json(401, { code: 'UNAUTHENTICATED' });
    });

    const results = await Promise.all([apiFetch('/api/v1/a'), apiFetch('/api/v1/b'), apiFetch('/api/v1/c')]);
    expect(results).toHaveLength(3);
    expect(refreshCalls).toBe(1);
    expect(mockStored).toBe(session(1).refreshToken); // token xoay vòng được cất lại
    expect(fetchFn.mock.calls.length).toBe(7); // 3 lỗi + 1 refresh + 3 gửi lại
  });

  it('refresh bị từ chối (401) → xoá token và báo hết phiên', async () => {
    const expired = jest.fn();
    setSessionExpiredHandler(expired);
    mockFetch((url) =>
      url.endsWith('/auth/refresh') ? json(401, { code: 'UNAUTHENTICATED' }) : json(401, { code: 'UNAUTHENTICATED' }),
    );
    await expect(apiFetch('/api/v1/progress/overview')).rejects.toMatchObject({ status: 401 });
    expect(mockStored).toBeNull();
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it('request dính 401 mà refresh không tới được máy chủ → không báo hết phiên', async () => {
    const expired = jest.fn();
    setSessionExpiredHandler(expired);
    mockFetch((url) => {
      if (url.endsWith('/auth/refresh')) throw new TypeError('Network request failed');
      return json(401, { code: 'UNAUTHENTICATED' });
    });
    await expect(apiFetch('/api/v1/progress/overview')).rejects.toMatchObject({ status: 401 });
    expect(mockStored).toBe('refresh-token-number-0-xxxxxxxx');
    expect(expired).not.toHaveBeenCalled();
  });

  it('mất mạng lúc refresh → GIỮ token để thử lại sau, không đá người dùng ra', async () => {
    mockFetch(() => {
      throw new TypeError('Network request failed');
    });
    await expect(refreshSession()).resolves.toBeNull();
    expect(mockStored).toBe('refresh-token-number-0-xxxxxxxx');
  });

  it('lỗi có envelope → ApiClientError mang detail/code/requestId', async () => {
    mockFetch(() => json(402, { detail: 'Hết hạn mức', code: 'QUOTA_EXCEEDED', requestId: 'req-1', meta: { used: 3 } }));
    await expect(apiFetch('/api/v1/courses', { method: 'POST', body: {} })).rejects.toMatchObject({
      status: 402,
      code: 'QUOTA_EXCEEDED',
      message: 'Hết hạn mức',
      requestId: 'req-1',
    });
  });
});
