import * as Haptics from 'expo-haptics';
import { createAudioPlayer } from 'expo-audio';
import { playFeedback, setSoundOn, warmSounds } from '../feedback';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
  impactAsync: jest.fn(async () => undefined),
  NotificationFeedbackType: { Success: 'success', Error: 'error', Warning: 'warning' },
  ImpactFeedbackStyle: { Heavy: 'heavy' },
}));

// Chạy trước các test khác: danh sách trình phát dùng chung cả file còn rỗng.
it('nạp sẵn âm thanh, mỗi lần một tiếng, lúc chấm không phải tạo nữa', () => {
  jest.useFakeTimers();
  const create = createAudioPlayer as jest.Mock;
  warmSounds();
  expect(create).not.toHaveBeenCalled();
  jest.runAllTimers();
  expect(create).toHaveBeenCalledTimes(4);
  warmSounds();
  playFeedback('correct');
  jest.runAllTimers();
  expect(create).toHaveBeenCalledTimes(4);
  jest.useRealTimers();
});

const players = () =>
  (createAudioPlayer as jest.Mock).mock.results.map((r) => r.value as { play: jest.Mock });
const plays = () => players().reduce((n, p) => n + p.play.mock.calls.length, 0);

it('đúng rung nhẹ, sai rung ba nhịp mạnh, đều có tiếng', () => {
  jest.useFakeTimers();
  const before = plays();
  playFeedback('correct');
  expect(Haptics.notificationAsync).toHaveBeenLastCalledWith('success');
  playFeedback('wrong');
  jest.runAllTimers();
  expect((Haptics.impactAsync as jest.Mock).mock.calls).toEqual([['heavy'], ['heavy'], ['heavy']]);
  expect(plays()).toBe(before + 2);
  jest.useRealTimers();
});

it('chọn đáp án chỉ rung nhẹ, không có tiếng', () => {
  const before = plays();
  playFeedback('select');
  expect(Haptics.selectionAsync).toHaveBeenCalled();
  expect(plays()).toBe(before);
});

it('tắt âm thanh thì vẫn rung', () => {
  const before = plays();
  (Haptics.notificationAsync as jest.Mock).mockClear();
  setSoundOn(false);
  playFeedback('correct');
  expect(plays()).toBe(before);
  expect(Haptics.notificationAsync).toHaveBeenCalled();
  setSoundOn(true);
});

it('máy không phát được âm thanh thì bỏ qua, không làm hỏng việc chấm bài', () => {
  players().forEach((p) =>
    p.play.mockImplementationOnce(() => {
      throw new Error('native');
    }),
  );
  expect(() => playFeedback('finish')).not.toThrow();
});
