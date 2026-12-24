import { Keyboard, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardFrame } from '../keyboard-frame';

jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));

const Probe = () => <Text>{`lề ${useSafeAreaInsets().bottom}`}</Text>;

const setup = () => {
  const on: Record<string, () => void> = {};
  jest.spyOn(Keyboard, 'addListener').mockImplementation((name, cb) => {
    on[name] = cb as () => void;
    return { remove: jest.fn() } as never;
  });
  const ui = (bottom: number) => (
    <SafeAreaInsetsContext.Provider value={{ top: 0, bottom, left: 0, right: 0 }}>
      <KeyboardFrame>
        <Probe />
      </KeyboardFrame>
    </SafeAreaInsetsContext.Provider>
  );
  let r!: ReactTestRenderer;
  act(() => {
    r = create(ui(34));
  });
  return {
    text: () => JSON.stringify(r.toJSON()),
    inset: (bottom: number) => act(() => r.update(ui(bottom))),
    fire: (kind: 'Show' | 'Hide') =>
      act(() => on[Object.keys(on).find((k) => k.endsWith(kind))!]!()),
    end: () => act(() => r.unmount()),
  };
};

it('bàn phím mở thì lề dưới về 0, đóng thì trả lại', () => {
  const s = setup();
  expect(s.text()).toContain('lề 34');
  s.fire('Show');
  expect(s.text()).toContain('lề 0');
  s.fire('Hide');
  expect(s.text()).toContain('lề 34');
  s.end();
});

it('bàn phím đang trượt: lề còn gồm cả bàn phím thì không đẩy thanh nút vọt lên', () => {
  const s = setup();
  s.inset(299); // Android báo lề trước khi có keyboardDidShow
  expect(s.text()).toContain('lề 0');
  s.fire('Show');
  s.fire('Hide'); // và báo đóng trước khi lề kịp co lại
  expect(s.text()).toContain('lề 0');
  s.inset(34);
  expect(s.text()).toContain('lề 34');
  s.end();
});
