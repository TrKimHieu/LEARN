import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { OncePopup } from '../once-popup';

const mockStore = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((k: string) => Promise.resolve(mockStore.get(k) ?? null)),
  setItem: jest.fn((k: string, v: string) => Promise.resolve(void mockStore.set(k, v))),
}));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

async function render(id?: string): Promise<ReactTestRenderer> {
  let r!: ReactTestRenderer;
  await act(async () => {
    r = create(<OncePopup id={id} title="Chỉ có đoạn trích" message="Tệp gốc ở máy khác." />);
  });
  return r;
}
const shown = (r: ReactTestRenderer) =>
  JSON.stringify(r.toJSON() ?? '').includes('Tệp gốc ở máy khác.');
const ok = (r: ReactTestRenderer) =>
  act(async () =>
    r.root.find((n) => n.props.accessibilityLabel === 'Đã hiểu' && n.props.onPress).props.onPress(),
  );

beforeEach(() => mockStore.clear());

it('hiện lần đầu, bấm Đã hiểu thì đóng và lần sau không hiện nữa', async () => {
  const r = await render('a');
  expect(shown(r)).toBe(true);
  await ok(r);
  expect(shown(r)).toBe(false);
  expect(shown(await render('a'))).toBe(false);
  expect(shown(await render('b'))).toBe(true);
});

it('chưa bấm Đã hiểu thì lần sau vẫn hiện', async () => {
  const r = await render('a');
  act(() => r.unmount());
  expect(shown(await render('a'))).toBe(true);
});

it('không có id: lần nào mở màn cũng hiện', async () => {
  await ok(await render());
  expect(shown(await render())).toBe(true);
});

it('không đọc được bộ nhớ máy: vẫn hiện', async () => {
  jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('x'));
  expect(shown(await render('a'))).toBe(true);
});
