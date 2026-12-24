import { StyleSheet, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { ProgressBar } from '@/components/ui';
import { light } from '@/theme/tokens';
import { SessionTop } from '../session-top';

jest.mock('expo-router', () => ({ router: { back: jest.fn() }, Stack: { Screen: () => null } }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => true }));

function colors(combo: number) {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(
      <SessionTop combo={combo} progress={{ done: 1, total: 5, label: 'Đã làm 1 trên 5 câu' }} />,
    );
  });
  const text = r.root.findAllByType(Text).find((t) => String(t.props.children).startsWith('COMBO'));
  const out = {
    bar: r.root.findByType(ProgressBar).props.fill as string | undefined,
    text: text && (StyleSheet.flatten(text.props.style) as { color?: string }).color,
  };
  act(() => r.unmount());
  return out;
}

it('chưa có combo thì thanh giữ màu thường', () => {
  expect(colors(1)).toEqual({ bar: undefined, text: undefined });
});

it.each([2, 3, 9])('combo x%i: chữ và thanh cùng một màu', (combo) => {
  expect(colors(combo)).toEqual({ bar: light.flame, text: light.flame });
});
