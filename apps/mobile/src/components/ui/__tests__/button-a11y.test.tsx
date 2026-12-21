import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Button } from '../button';

/**
 * TEST TRUY CẬP CỦA NÚT (A11Y-03): trình đọc màn hình (TalkBack/VoiceOver) cần biết đây là nút, tên
 * là gì, đang bận hay bị khoá. Nút dùng ở mọi màn nên lỗi ở đây ảnh hưởng toàn app.
 */

jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({ usePalette: () => jest.requireActual('@/theme/tokens').light }));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => true }));

const pressable = (r: ReactTestRenderer) =>
  r.root.find((n) => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function');
const render = (el: React.ReactElement) => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(el);
  });
  return r;
};

it('có vai trò button và tên lấy từ nhãn', () => {
  const p = pressable(render(<Button label="Nộp bài" onPress={() => {}} />));
  expect(p.props.accessibilityLabel).toBe('Nộp bài');
});

it('accessibilityLabel riêng ghi đè nhãn hiển thị', () => {
  const p = pressable(render(<Button label="OK" accessibilityLabel="Xác nhận nộp bài" onPress={() => {}} />));
  expect(p.props.accessibilityLabel).toBe('Xác nhận nộp bài');
});

it('đang tải: báo bận và không nhận chạm', () => {
  const p = pressable(render(<Button label="Gửi" loading onPress={() => {}} />));
  expect(p.props['aria-busy']).toBe(true);
  expect(p.props.disabled).toBe(true);
});

it('bị khoá: báo disabled cho trình đọc màn hình', () => {
  const p = pressable(render(<Button label="Gửi" disabled onPress={() => {}} />));
  expect(p.props['aria-disabled']).toBe(true);
  expect(p.props.disabled).toBe(true);
});

it('bình thường: không bận, không khoá', () => {
  const p = pressable(render(<Button label="Gửi" onPress={() => {}} />));
  expect(p.props.disabled).toBe(false);
  expect(p.props['aria-busy']).toBeFalsy();
});
