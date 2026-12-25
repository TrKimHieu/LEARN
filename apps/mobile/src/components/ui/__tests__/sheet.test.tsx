import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Sheet } from '../sheet';
import { Txt } from '../text';

jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
let mockBottom = 0;
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: mockBottom, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

it.each(['ios', 'android'] as const)('bàn phím không che bảng trên %s', (os) => {
  const os0 = jest.replaceProperty(Platform, 'OS', os);
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(
      <Sheet open title="Thêm thẻ" onClose={() => {}}>
        <Txt>A</Txt>
      </Sheet>,
    );
  });
  expect(tree.root.findByType(KeyboardAvoidingView).props.behavior).toBe('padding');
  // Chạm Lưu lúc bàn phím mở là lưu luôn, không mất một cú chạm để đóng bàn phím.
  expect(tree.root.findByType(ScrollView).props.keyboardShouldPersistTaps).toBe('handled');
  act(() => tree.unmount());
  os0.restore();
});

it.each([
  ['ios', 'keyboardWillShow', 'keyboardWillHide'],
  ['android', 'keyboardDidShow', 'keyboardDidHide'],
] as const)('bàn phím mở trên %s: không cộng thêm khoảng đáy an toàn', (os, show, hide) => {
  const os0 = jest.replaceProperty(Platform, 'OS', os);
  // Android tính cả bàn phím vào khoảng đáy an toàn.
  mockBottom = 300;
  const on: Record<string, () => void> = {};
  const spy = jest.spyOn(Keyboard, 'addListener').mockImplementation(((
    e: string,
    f: () => void,
  ) => {
    on[e] = f;
    return { remove: jest.fn() };
  }) as never);
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(
      <Sheet open onClose={() => {}}>
        <Txt>A</Txt>
      </Sheet>,
    );
  });
  const bottom = () =>
    StyleSheet.flatten(tree.root.find((n) => n.props.accessibilityViewIsModal).props.style)
      .paddingBottom;
  const closed = bottom();
  act(() => on[show]!());
  expect(bottom()).toBe(closed - 300);
  act(() => on[hide]!());
  expect(bottom()).toBe(closed);
  act(() => tree.unmount());
  spy.mockRestore();
  os0.restore();
  mockBottom = 0;
});

it.each([
  ['kéo quá 80', 120, 0, 1],
  ['hất nhanh', 40, 1_200, 1],
  ['kéo ngắn rồi thả', 40, 100, 0],
] as const)('%s: gọi đóng đúng lúc', async (_, translationY, velocityY, times) => {
  const onClose = jest.fn();
  act(() => {
    create(
      <Sheet open title="Thêm thẻ" onClose={onClose}>
        <Txt>A</Txt>
      </Sheet>,
    );
  });
  await act(async () => {
    fireGestureHandler(getByGestureTestId('sheet-drag') as never, [
      { translationY: 10, velocityY },
      { translationY, velocityY },
    ]);
  });
  expect(onClose).toHaveBeenCalledTimes(times);
});
