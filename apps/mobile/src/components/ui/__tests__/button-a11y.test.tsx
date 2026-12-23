import { render, screen, userEvent } from '@testing-library/react-native';
import { Button } from '../button';

/**
 * TEST TRUY CẬP CỦA NÚT (A11Y-03): trình đọc màn hình (TalkBack/VoiceOver) cần biết đây là nút, tên
 * là gì, đang bận hay bị khoá. Nút dùng ở mọi màn nên lỗi ở đây ảnh hưởng toàn app.
 */

jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({ usePalette: () => jest.requireActual('@/theme/tokens').light }));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => true }));

it('có vai trò button và tên lấy từ nhãn', async () => {
  await render(<Button label="Nộp bài" onPress={() => {}} />);
  expect(screen.getByRole('button', { name: 'Nộp bài' })).toBeOnTheScreen();
});

it('accessibilityLabel riêng ghi đè nhãn hiển thị', async () => {
  await render(<Button label="OK" accessibilityLabel="Xác nhận nộp bài" onPress={() => {}} />);
  expect(screen.getByRole('button', { name: 'Xác nhận nộp bài' })).toBeOnTheScreen();
});

it.each([
  ['đang tải: báo bận và không nhận chạm', { loading: true }, { busy: true }],
  ['bị khoá: báo disabled và không nhận chạm', { disabled: true }, { disabled: true }],
])('%s', async (_name, props, state) => {
  const onPress = jest.fn();
  await render(<Button label="Gửi" onPress={onPress} {...props} />);
  await userEvent.press(screen.getByRole('button', state));
  expect(onPress).not.toHaveBeenCalled();
});

it('bình thường: không bận, không khoá, bấm được', async () => {
  const onPress = jest.fn();
  await render(<Button label="Gửi" onPress={onPress} />);
  const button = screen.getByRole('button', { busy: false });
  expect(button).toBeEnabled();
  await userEvent.press(button);
  expect(onPress).toHaveBeenCalledTimes(1);
});
