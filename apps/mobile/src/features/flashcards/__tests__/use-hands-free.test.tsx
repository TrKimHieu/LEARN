import { AppState } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

const log: string[] = [];
let mockHeard: (string | Error)[] = [];
let mockMic = true;
jest.mock('@/lib/voice', () => ({
  say: async (t: string) => void log.push(`say:${t}`),
  listenOnce: async (lang: string) => {
    const next = mockHeard.shift() ?? '';
    log.push(`listen:${lang}`);
    if (next instanceof Error) throw next;
    return next;
  },
  silence: () => undefined,
}));
jest.mock('@/lib/dictation', () => ({
  MIC_DENIED: 'Cần quyền micro',
  recognitionAvailable: () => true,
  requestMic: async () => mockMic,
}));
const mockAwake = jest.fn(async () => undefined);
const mockSleep = jest.fn(async () => undefined);
jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: () => mockAwake(),
  deactivateKeepAwake: () => mockSleep(),
}));

const { useHandsFree } = require('../use-hands-free') as typeof import('../use-hands-free');

const CARDS = Array.from({ length: 5 }, (_, i) => ({ id: `c${i}`, front: `Hỏi ${i}`, back: `Đáp ${i}` }));
const graded: string[] = [];
const checked: string[] = [];
let saveOk = true;
const out = {} as {
  h: ReturnType<typeof useHandsFree>;
  setManual: (v: { index: number; revealed: boolean }) => void;
};

function Host() {
  const { useEffect, useState } = jest.requireActual<typeof import('react')>('react');
  const [s, setS] = useState({ index: 0, revealed: false });
  const h = useHandsFree({
    card: CARDS[s.index] ?? null,
    revealed: s.revealed,
    flip: () => {
      log.push('flip');
      setS((c) => ({ ...c, revealed: true }));
    },
    grade: async (g) => {
      graded.push(`${CARDS[s.index]!.id}:${g}`);
      if (saveOk) setS((c) => ({ index: c.index + 1, revealed: false }));
      return saveOk;
    },
    check: async (_id, text) => {
      checked.push(text);
      return { verdict: 'match', similarity: 1 };
    },
  });
  useEffect(() => void Object.assign(out, { h, setManual: setS }));
  return null;
}

let tree: ReactTestRenderer;
// Mỗi `act` một bước ngắn để React kịp vẽ thẻ kế giữa các bước.
const run = async (ms: number) => {
  for (let t = 0; t < ms; t += 250) await act(async () => void (await jest.advanceTimersByTimeAsync(250)));
};
const start = async () => {
  await act(async () => {
    tree = create(<Host />);
  });
  await act(async () => out.h.start());
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  log.length = graded.length = checked.length = 0;
  mockHeard = [];
  mockMic = true;
  saveOk = true;
});
afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
});

it('ôn 5 thẻ liên tiếp không chạm màn hình', async () => {
  mockHeard = CARDS.flatMap((c, i) => [c.back, i === 2 ? 'chưa thuộc' : 'thuộc']);
  await start();
  await run(20_000);
  expect(graded).toEqual(['c0:GOOD', 'c1:GOOD', 'c2:AGAIN', 'c3:GOOD', 'c4:GOOD']);
  expect(checked).toEqual(CARDS.map((c) => c.back));
  expect(log.slice(0, 7)).toEqual([
    'say:Hỏi 0',
    'listen:vi-VN',
    'flip',
    'say:Khớp đáp án.',
    'say:Đáp 0',
    'say:Thuộc hay chưa thuộc?',
    'listen:vi-VN',
  ]);
  // Hết thẻ thì thôi giữ màn sáng.
  expect(out.h.on).toBe(false);
  expect(mockSleep).toHaveBeenCalled();
});

it('im lặng: vẫn lật thẻ, không so đáp án; không trả lời mức nhớ thì tắt và không tự chấm', async () => {
  await start();
  await run(5_000);
  expect(checked).toEqual([]);
  expect(log.filter((x) => x === 'flip')).toHaveLength(1);
  expect(log.filter((x) => x === 'say:Thuộc hay chưa thuộc?')).toHaveLength(3);
  expect(graded).toEqual([]);
  expect(out.h.on).toBe(false);
});

it('"đọc lại" đọc hai mặt rồi hỏi lại; "dừng" thì tắt, không chấm', async () => {
  mockHeard = ['', 'đọc lại', 'dừng'];
  await start();
  await run(5_000);
  expect(log.filter((x) => x === 'say:Hỏi 0')).toHaveLength(2);
  expect(graded).toEqual([]);
  expect(out.h.on).toBe(false);
});

it('chưa lưu được mức nhớ thì dừng ở thẻ đó', async () => {
  saveOk = false;
  mockHeard = ['', 'thuộc'];
  await start();
  await run(5_000);
  expect(graded).toEqual(['c0:GOOD']);
  expect(out.h.on).toBe(false);
});

it('từ chối micro hoặc máy không nghe được: báo lỗi, về nút bấm', async () => {
  mockMic = false;
  await start();
  expect(out.h).toMatchObject({ on: false, error: 'Cần quyền micro' });
  mockMic = true;
  mockHeard = [new Error('network')];
  await act(async () => out.h.start());
  await run(2_000);
  expect(out.h.on).toBe(false);
  expect(out.h.error).toContain('Không nhận được giọng nói');
});

it('người học vuốt sang thẻ khác giữa chừng: bỏ lượt cũ, chạy thẻ mới', async () => {
  await start();
  await act(async () => out.setManual({ index: 1, revealed: false }));
  await run(600);
  expect(log).not.toContain('say:Hỏi 0');
  expect(log).toContain('say:Hỏi 1');
});

it('rời app thì dừng', async () => {
  const spy = jest.spyOn(AppState, 'addEventListener');
  await start();
  const handler = spy.mock.calls.find(([e]) => e === 'change')![1] as (s: string) => void;
  await act(async () => handler('background'));
  expect(out.h.on).toBe(false);
});
