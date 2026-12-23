import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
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
jest.mock('@/features/flashcards/flashcards-api', () => ({ useCheckCardAnswer: () => ({ mutate: jest.fn() }) }));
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

  it('bị chặn vĩnh viễn: có nút mở Cài đặt; cấp quyền rồi bấm nói lại thì nút mất', async () => {
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    await deny(false);
    await fireEvent.press(screen.getByText('Mở Cài đặt'));
    expect(open).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByText('Nói đáp án'));
    await screen.findByText('Dừng nghe');
    expect(screen.queryByText('Mở Cài đặt')).toBeNull();
  });

  it('còn hỏi lại được: không có nút mở Cài đặt', async () => {
    await deny(true);
    expect(screen.queryByText('Mở Cài đặt')).toBeNull();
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
