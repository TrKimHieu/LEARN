import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Sheet } from '../sheet';
import { Txt } from '../text';

jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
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
