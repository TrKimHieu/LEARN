import { act, create } from 'react-test-renderer';

const handlers: Record<string, ((e: unknown) => void)[]> = {};
const mockModule = {
  isRecognitionAvailable: jest.fn(() => true),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  start: jest.fn(),
  stop: jest.fn(),
};
jest.mock('expo-speech-recognition', () => ({
  ExpoSpeechRecognitionModule: mockModule,
  useSpeechRecognitionEvent: (name: string, fn: (e: unknown) => void) => {
    (handlers[name] ??= []).push(fn);
  },
}));

// require sau khi mock đã khai báo (import bị đẩy lên trước `mockModule`).
const { joinDictation, useDictation } = require('../dictation') as typeof import('../dictation');

const emit = (name: string, e: unknown) => handlers[name]?.forEach((fn) => fn(e));

it('ghép chữ nói sau phần đã gõ', () => {
  expect(joinDictation('Quang hợp ', 'cần ánh sáng')).toBe('Quang hợp cần ánh sáng');
  expect(joinDictation('', ' hello ')).toBe('hello');
  expect(joinDictation('giữ nguyên', '  ')).toBe('giữ nguyên');
});

it('chỉ ô đang nghe nhận chữ; từ chối quyền thì báo lỗi', async () => {
  const a = jest.fn();
  const b = jest.fn();
  let da!: ReturnType<typeof import('../dictation').useDictation>;
  function A() {
    da = useDictation(a);
    return null;
  }
  function B() {
    useDictation(b);
    return null;
  }
  act(() => {
    create(
      <>
        <A />
        <B />
      </>,
    );
  });
  expect(da.available).toBe(true);
  await act(async () => {
    await da.start('Đã gõ', 'vi-VN');
  });
  expect(mockModule.start).toHaveBeenCalledWith({ lang: 'vi-VN', interimResults: true });
  act(() => emit('result', { results: [{ transcript: 'thêm chữ' }] }));
  expect(a).toHaveBeenLastCalledWith('Đã gõ thêm chữ');
  expect(b).not.toHaveBeenCalled();

  mockModule.requestPermissionsAsync.mockResolvedValueOnce({ granted: false });
  await act(async () => {
    await da.start('', 'en-US');
  });
  expect(da.error).toContain('Cần quyền micro');
});

test('Expo Go (thiếu module native): import không ném lỗi', () => {
  jest.isolateModules(() => {
    jest.doMock('expo-speech-recognition', () => {
      throw new Error("Cannot find native module 'ExpoSpeechRecognition'");
    });
    expect(() => require('../dictation')).not.toThrow();
  });
});
