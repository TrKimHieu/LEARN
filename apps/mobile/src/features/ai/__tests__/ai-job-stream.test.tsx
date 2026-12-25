import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { AiJobSummary } from '@/contracts';

const mockFetch = jest.fn();
jest.mock('@/lib/api-client', () => ({
  apiFetch: (...a: unknown[]) => mockFetch(...a),
  authHeaders: () => ({ Authorization: 'Bearer t' }),
}));
jest.mock('@/lib/config', () => ({ config: { apiUrl: 'http://api' } }));
jest.mock('@/features/credits/credits-api', () => ({ refreshCredits: jest.fn(), useAfterSpend: () => jest.fn() }));
jest.mock('../ai-consent', () => ({ useAiConsent: () => jest.fn() }));

const { useAiJob } = require('../ai-api') as typeof import('../ai-api');

class FakeXhr {
  static all: FakeXhr[] = [];
  readyState = 0;
  status = 0;
  responseText = '';
  aborted = false;
  headers: Record<string, string> = {};
  url = '';
  onreadystatechange: () => void = () => {};
  onprogress: () => void = () => {};
  constructor() {
    FakeXhr.all.push(this);
  }
  open(_m: string, url: string) {
    this.url = url;
  }
  setRequestHeader(k: string, v: string) {
    this.headers[k] = v;
  }
  send() {}
  abort() {
    this.aborted = true;
  }
  state(readyState: number, status = 200) {
    this.readyState = readyState;
    this.status = status;
    this.onreadystatechange();
  }
  push(chunk: string) {
    this.responseText += chunk;
    this.onprogress();
  }
}

const job = (over: Partial<AiJobSummary> = {}) =>
  ({ id: 'j1', status: 'RUNNING', progress: 10, progressLabel: 'Đang đọc', error: null, ...over }) as AiJobSummary;
const ev = (o: object) => `data: ${JSON.stringify({ jobId: 'j1', ...o })}\n\n`;

const out: { seen?: AiJobSummary } = {};
function Host() {
  const { data } = useAiJob('j1');
  useEffect(() => void (out.seen = data));
  return null;
}
let tree: ReactTestRenderer;
let client: QueryClient;
const tick = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const original = global.XMLHttpRequest;

beforeEach(async () => {
  jest.useFakeTimers();
  FakeXhr.all = [];
  global.XMLHttpRequest = FakeXhr as never;
  mockFetch.mockReset().mockImplementation(async () => job());
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    tree = create(<QueryClientProvider client={client}><Host /></QueryClientProvider>);
  });
  await tick(1);
});
afterEach(() => {
  act(() => tree.unmount());
  client.clear();
  jest.useRealTimers();
  global.XMLHttpRequest = original;
});

it('nhận tiến độ trực tiếp, kể cả sự kiện bị cắt đôi, và không hỏi lại dồn dập', async () => {
  const x = FakeXhr.all[0]!;
  expect(x.url).toBe('http://api/api/v1/ai/jobs/j1/stream');
  expect(x.headers.Authorization).toBe('Bearer t');
  await act(async () => x.state(2));
  const whole = ev({ status: 'RUNNING', progress: 45, label: 'Đang soạn bài 2' });
  await act(async () => x.push(`: hb\n\n${whole.slice(0, 20)}`));
  expect(out.seen?.progress).toBe(10);
  await act(async () => x.push(whole.slice(20)));
  await tick(1);
  expect(out.seen).toMatchObject({ progress: 45, progressLabel: 'Đang soạn bài 2' });
  const calls = mockFetch.mock.calls.length;
  await tick(10_000);
  expect(mockFetch.mock.calls.length).toBe(calls);
});

it('sự kiện kết thúc: đọc lại bản đầy đủ rồi đóng stream', async () => {
  const x = FakeXhr.all[0]!;
  await act(async () => x.state(2));
  mockFetch.mockImplementation(async () => job({ status: 'SUCCEEDED', progress: 100 }));
  await act(async () => x.push(ev({ status: 'SUCCEEDED', progress: 100 })));
  await tick(1);
  expect(out.seen?.status).toBe('SUCCEEDED');
  expect(x.aborted).toBe(true);
});

it('stream hỏng: hỏi lại mỗi 2 giây như cũ và thử nối lại', async () => {
  await act(async () => FakeXhr.all[0]!.state(4, 0));
  const calls = mockFetch.mock.calls.length;
  await tick(4_100);
  expect(mockFetch.mock.calls.length).toBeGreaterThanOrEqual(calls + 2);
  await tick(6_000);
  expect(FakeXhr.all).toHaveLength(2);
});

it('tiến độ không bao giờ lùi', async () => {
  const x = FakeXhr.all[0]!;
  await act(async () => x.state(2));
  await act(async () => x.push(ev({ status: 'RUNNING', progress: 60 }) + ev({ status: 'RUNNING', progress: 30 })));
  await tick(1);
  expect(out.seen?.progress).toBe(60);
});
