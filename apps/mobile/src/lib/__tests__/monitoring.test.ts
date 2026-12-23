/**
 * Báo lỗi về Sentry: chỉ gửi lỗi đáng điều tra, và không để lộ dữ liệu người học (slide 9.5: "Chỉ
 * gửi dữ liệu đủ để điều tra; loại token, thông tin cá nhân và phản hồi thô từ máy chủ").
 */
import type { Breadcrumb, ErrorEvent } from '@sentry/react-native';
import { ApiClientError } from '../api-client';
import { scrubBreadcrumb, scrubEvent, worthReporting } from '../monitoring';

const mockInit = jest.fn();
const mockCapture = jest.fn((..._args: unknown[]) => 'event-id-1');
jest.mock('@sentry/react-native', () => ({
  init: (o: unknown) => mockInit(o),
  captureException: (...a: unknown[]) => mockCapture(...a),
}));

type Monitoring = typeof import('../monitoring');
function load(dsn?: string): Monitoring {
  if (dsn) process.env.EXPO_PUBLIC_SENTRY_DSN = dsn;
  else delete process.env.EXPO_PUBLIC_SENTRY_DSN;
  let mod!: Monitoring;
  jest.isolateModules(() => {
    mod = jest.requireActual<Monitoring>('../monitoring');
  });
  return mod;
}
beforeEach(() => jest.clearAllMocks());
afterAll(() => {
  delete process.env.EXPO_PUBLIC_SENTRY_DSN;
});

it('không có DSN thì không khởi động và không gửi gì', () => {
  const m = load();
  m.startMonitoring();
  expect(m.reportError(new Error('x'), 'render')).toBeNull();
  expect(mockInit).not.toHaveBeenCalled();
  expect(mockCapture).not.toHaveBeenCalled();
});

it('có DSN thì khởi động, không bật gửi thông tin cá nhân', () => {
  load('https://key@sentry.test/1').startMonitoring();
  expect(mockInit).toHaveBeenCalledWith(
    expect.objectContaining({ dsn: 'https://key@sentry.test/1', sendDefaultPii: false }),
  );
});

it('gửi lỗi kèm tên thao tác và mã request, trả Event ID', () => {
  const m = load('https://key@sentry.test/1');
  const error = Object.assign(new Error('hỏng'), { requestId: 'req-9' });
  expect(m.reportError(error, 'mutation')).toBe('event-id-1');
  expect(mockCapture).toHaveBeenCalledWith(error, {
    tags: { kind: 'mutation', requestId: 'req-9' },
  });
});

describe('worthReporting', () => {
  it.each([
    ['mất mạng', new ApiClientError(0, 'NETWORK', 'x'), false],
    ['hết credit', new ApiClientError(402, 'QUOTA_EXCEEDED', 'x'), false],
    ['không có quyền', new ApiClientError(403, undefined, 'x'), false],
    ['máy chủ hỏng', new ApiClientError(500, undefined, 'x'), true],
    ['lỗi trong mã app', new TypeError('x'), true],
    ['người dùng rời màn', Object.assign(new Error('x'), { name: 'AbortError' }), false],
  ])('%s', (_name, error, expected) => expect(worthReporting(error)).toBe(expected));
});

describe('lọc dữ liệu riêng tư', () => {
  it('xoá email, token và phần truy vấn khỏi lỗi; bỏ user, request, extra', () => {
    const event = scrubEvent({
      type: undefined,
      user: { id: 'u1', email: 'an@example.com' },
      request: { url: 'https://api.test/x?q=bi-mat' },
      extra: { body: 'câu trả lời của học sinh' },
      message: 'gửi tới an.nguyen@example.com thất bại',
      exception: {
        values: [
          {
            type: 'Error',
            value: 'Bearer abc.def-123 eyJhbGciOi.eyJzdWIi.c2ln https://api.test/v1/users?q=an',
          },
        ],
      },
    } as ErrorEvent);
    const text = JSON.stringify(event);
    for (const secret of ['example.com', 'abc.def', 'eyJ', 'q=', 'bi-mat', 'học sinh', 'u1'])
      expect(text).not.toContain(secret);
    expect(event.exception?.values?.[0]?.value).toContain('https://api.test/v1/users');
  });

  it('vết thao tác: bỏ console và chạm (có chữ trên màn), giữ request không kèm truy vấn', () => {
    expect(scrubBreadcrumb({ category: 'console', message: 'x' })).toBeNull();
    expect(scrubBreadcrumb({ category: 'touch', message: 'Đáp án B' })).toBeNull();
    const crumb = scrubBreadcrumb({
      category: 'fetch',
      data: { method: 'GET', url: 'https://api.test/a?q=an', status_code: 500, body: 'thô' },
    } as Breadcrumb);
    expect(crumb?.data).toEqual({ method: 'GET', url: 'https://api.test/a', status_code: 500 });
  });
});
