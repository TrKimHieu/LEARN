import { StyleSheet, type ViewStyle } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Button, IconButton } from '../button';
import { Icon } from '../icon';

jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const render = (el: React.ReactElement) => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(el);
  });
  return r;
};
const styles = (r: ReactTestRenderer) =>
  r.root
    .findAll((n) => typeof n.type === 'string' && n.props.style)
    .map((n) => StyleSheet.flatten(n.props.style) as ViewStyle & { fontSize?: number });

/** Bảng kích thước nút: cao, chữ, icon, khoảng icon–chữ, lề hai bên, lề phía có icon. */
it.each([
  ['sm', 32, 14, 16, 4, 16, 12],
  ['md', 44, 16, 20, 8, 24, 20],
  ['lg', 52, 16, 24, 8, 32, 24],
] as const)('nút %s đúng bảng kích thước', (size, height, font, icon, gap, pad, iconPad) => {
  const plain = styles(render(<Button label="Tiếp" size={size} />));
  const face = plain.find((s) => s.minHeight === height)!;
  expect(face).toMatchObject({ paddingLeft: pad, paddingRight: pad });
  expect(plain.some((s) => s.fontSize === font)).toBe(true);

  const left = render(<Button label="Tiếp" size={size} icon="plus" />);
  expect(styles(left).find((s) => s.minHeight === height)).toMatchObject({
    paddingLeft: iconPad,
    paddingRight: pad,
  });
  expect(styles(left).some((s) => s.gap === gap)).toBe(true);
  expect(left.root.findByType(Icon).props.size).toBe(icon);

  const right = render(<Button label="Tiếp" size={size} iconRight="plus" />);
  expect(styles(right).find((s) => s.minHeight === height)).toMatchObject({
    paddingLeft: pad,
    paddingRight: iconPad,
  });

  const only = render(<IconButton icon="plus" label="Thêm" size={size} onPress={() => {}} />);
  expect(styles(only).some((s) => s.width === height && s.height === height)).toBe(true);
  expect(only.root.findByType(Icon).props.size).toBe(icon);
});

it('nút nhỏ 32 vẫn có vùng chạm ít nhất 44', () => {
  for (const el of [
    <Button key="a" label="Gỡ" size="sm" />,
    <IconButton key="b" icon="x" label="Đóng" size="sm" onPress={() => {}} />,
  ]) {
    const slop = render(el).root.find((n) => n.props.hitSlop !== undefined).props.hitSlop;
    expect(32 + 2 * slop).toBeGreaterThanOrEqual(44);
  }
});

it('nút giãn theo hàng: lề hai bên hẹp lại để nhãn không bẻ dòng trên máy nhỏ', () => {
  for (const el of [
    <Button key="a" label="Ôn bộ này" size="lg" style={{ flex: 1 }} />,
    <Button key="b" label="Ôn bộ này" size="lg" fullWidth />,
  ])
    expect(styles(render(el)).find((s) => s.minHeight === 52)).toMatchObject({
      paddingLeft: 12,
      paddingRight: 12,
    });
});
