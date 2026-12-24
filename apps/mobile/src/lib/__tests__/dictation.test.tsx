import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, Linking } from 'react-native';
import { act, create } from 'react-test-renderer';

const handlers: Record<string, ((e: unknown) => void)[]> = {};
const mockModule = {
  isRecognitionAvailable: jest.fn(() => true),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  start: jest.fn(),
  stop: jest.fn(),
};
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({ usePalette: () => jest.requireActual('@/theme/tokens').light }));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));
jest.mock('@/features/flashcards/flashcards-api', () => ({ useCheckCardAnswer: () => ({ mutate: jest.fn(), reset: jest.fn() }) }));
jest.mock('expo-speech-recognition', () => ({
  ExpoSpeechRecognitionModule: mockModule,
  useSpeechRecognitionEvent: (name: string, fn: (e: unknown) => void) => {
    (handlers[name] ??= []).push(fn);
  },
}));

// require sau khi mock đã khai báo (import bị đẩy lên trước `mockModule`).
const { joinDictation, useDictation } = require('../dictation') as typeof import('../dictation');

const { SpokenAnswer } = require('@/features/flashcards/components/spoken-answer') as typeof import('@/features/flashcards/components/spoken-answer');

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
  function A() { da = useDictation(a); return null; }
  function B() { useDictation(b); return null; }
  act(() => { create(<><A /><B /></>); });
  expect(da.available).toBe(true);
  await act(async () => { await da.start('Đã gõ', 'vi-VN'); });
  expect(mockModule.start).toHaveBeenCalledWith({ lang: 'vi-VN', interimResults: true });
  act(() => emit('result', { results: [{ transcript: 'thêm chữ' }] }));
  expect(a).toHaveBeenLastCalledWith('Đã gõ thêm chữ');
  expect(b).not.toHaveBeenCalled();

  mockModule.requestPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: true });
  await act(async () => { await da.start('', 'en-US'); });
  expect(da.error).toContain('Cần quyền micro');
});

describe('SpokenAnswer: quyền micro', () => {
  const deny = async (canAskAgain: boolean) => {
    mockModule.requestPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain });
    await render(<SpokenAnswer cardId="c1" back="Lục lạp" />);
    await fireEvent.press(screen.getByText('Nói đáp án'));
    await screen.findByText(/Cần quyền micro/);
  };

  it('bị chặn vĩnh viễn: hộp thoại có nút mở Cài đặt, không bị thanh dưới che', async () => {
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await deny(false);
    expect(alert).toHaveBeenCalledTimes(1);
    alert.mock.calls[0]![2]!.find((b) => b.text === 'Mở Cài đặt')!.onPress!();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('còn hỏi lại được: không hiện hộp thoại', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    alert.mockClear();
    await deny(true);
    expect(alert).not.toHaveBeenCalled();
  });
});

test('Expo Go (thiếu module native): import không ném lỗi', () => {
  jest.isolateModules(() => {
    jest.doMock('expo-speech-recognition', () => {
      throw new Error("Cannot find native module 'ExpoSpeechRecognition'");
    });
    expect(() => require('../dictation')).not.toThrow();
  });
});
