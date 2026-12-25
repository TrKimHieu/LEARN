const handlers: Record<string, ((e?: unknown) => void)[]> = {};
const mockRemove = jest.fn();
const mockModule = {
  start: jest.fn(),
  stop: jest.fn(),
  abort: jest.fn(),
  addListener: jest.fn((name: string, fn: (e?: unknown) => void) => {
    (handlers[name] ??= []).push(fn);
    return { remove: mockRemove };
  }),
};
jest.mock('../dictation', () => ({ recognition: () => mockModule }));
const mockSpeak = jest.fn();
jest.mock('expo-speech', () => ({ speak: (...a: unknown[]) => mockSpeak(...a), stop: jest.fn() }));

const { listenOnce, say } = require('../voice') as typeof import('../voice');
const emit = (name: string, e?: unknown) => handlers[name]?.forEach((fn) => fn(e));

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  for (const k of Object.keys(handlers)) delete handlers[k];
});
afterEach(() => jest.useRealTimers());

it('listenOnce trả câu cuối cùng nghe được và gỡ hết bộ nghe', async () => {
  const p = listenOnce('vi-VN');
  emit('result', { results: [{ transcript: 'lục' }] });
  emit('result', { results: [{ transcript: 'lục lạp ' }] });
  emit('end');
  await expect(p).resolves.toBe('lục lạp');
  expect(mockRemove).toHaveBeenCalledTimes(3);
});

it('im lặng là chuỗi rỗng, lỗi khác thì ném', async () => {
  const quiet = listenOnce('vi-VN');
  emit('error', { error: 'no-speech' });
  emit('end');
  await expect(quiet).resolves.toBe('');
  const broken = listenOnce('vi-VN');
  emit('error', { error: 'network' });
  emit('end');
  await expect(broken).rejects.toThrow('network');
});

it('engine không báo kết thúc thì tự dừng sau giờ chờ', async () => {
  const p = listenOnce('vi-VN');
  jest.advanceTimersByTime(12_000);
  expect(mockModule.stop).toHaveBeenCalled();
  jest.advanceTimersByTime(3_000);
  await expect(p).resolves.toBe('');
});

it('say xong khi đọc hết, hoặc khi giọng đọc im re quá lâu', async () => {
  const p = say('Lục lạp');
  mockSpeak.mock.calls[0][1].onDone();
  await expect(p).resolves.toBeUndefined();
  const stuck = say('Lục lạp');
  jest.advanceTimersByTime(20_000);
  await expect(stuck).resolves.toBeUndefined();
});
