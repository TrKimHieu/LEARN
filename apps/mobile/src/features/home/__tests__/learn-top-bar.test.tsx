import { Image } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { LearnTopBar } from '../components/learn-top-bar';

const mockGo = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (h: unknown) => mockGo(h), navigate: (h: unknown) => mockGo(h) },
}));
let mockBalance: number | undefined = 45_600;
jest.mock('@/features/credits/credits-api', () => ({
  useCredits: () => ({ data: mockBalance === undefined ? undefined : { balance: mockBalance } }),
}));
jest.mock('@/features/notifications/notification-bell', () => ({ NotificationBell: () => 'BELL' }));
const mockIcon = jest.fn((_: { name: string; color?: string }) => null);
jest.mock('@/components/ui/icon', () => ({
  Icon: (p: { name: string; color?: string }) => mockIcon(p),
}));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));

const course = { id: 'c1', title: 'IE104 - Công nghệ Web' };
function render(props: Partial<Parameters<typeof LearnTopBar>[0]> = {}): ReactTestRenderer {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(
      <LearnTopBar course={course} streak={6} studiedToday onSwitch={jest.fn()} {...props} />,
    );
  });
  return r;
}
const texts = (r: ReactTestRenderer) =>
  r.root
    .findAll((n) => ['string', 'number'].includes(typeof n.props.children))
    .map((n) => String(n.props.children));
const button = (r: ReactTestRenderer, label: string | RegExp) =>
  r.root.find(
    (n) =>
      typeof n.props.onPress === 'function' &&
      typeof n.props.accessibilityLabel === 'string' &&
      (typeof label === 'string'
        ? n.props.accessibilityLabel === label
        : label.test(n.props.accessibilityLabel)),
  );

beforeEach(() => {
  mockGo.mockClear();
  mockBalance = 45_600;
});

it('mỗi mục chỉ có hình và số ngắn: mã khoá, chuỗi, credit; không có tim, XP', () => {
  const t = texts(render());
  expect(t).toEqual(expect.arrayContaining(['IE104', '6', '45,6k']));
  expect(t.join('|')).not.toMatch(/ngày|credit|tim|XP/);
});

it('trình đọc màn hình vẫn nghe đủ nghĩa', () => {
  const r = render({ studiedToday: false });
  button(r, 'Khoá đang học: IE104 - Công nghệ Web. Đổi khoá');
  button(r, 'Chuỗi 6 ngày học, hôm nay chưa học. Xem tiến độ');
  button(r, 'Còn 45.600 credit. Mở để nạp');
});

it('tên viết tắt tự đặt và ảnh của khoá thay cho mặc định', () => {
  const r = render({
    course: { ...course, code: 'WEB', coverImage: 'data:image/png;base64,AA==' },
  });
  expect(texts(r)).toContain('WEB');
  expect(texts(r)).not.toContain('IE104');
  expect(r.root.findByType(Image).props.source).toEqual({ uri: 'data:image/png;base64,AA==' });
});

it('chạm từng mục: đổi khoá, tiến độ, nạp credit', () => {
  const onSwitch = jest.fn();
  const r = render({ onSwitch });
  act(() => button(r, /^Khoá đang học/).props.onPress());
  expect(onSwitch).toHaveBeenCalled();
  act(() => button(r, /^Chuỗi/).props.onPress());
  act(() => button(r, /credit/).props.onPress());
  expect(mockGo.mock.calls.map(([h]) => h)).toEqual(['/progress', '/credits']);
});

it('chưa tải xong chuỗi và số dư thì chưa hiện; người mới thấy chuỗi 0', () => {
  mockBalance = undefined;
  const r = render({ streak: undefined });
  expect(r.root.findAll((n) => /^Chuỗi|credit/.test(n.props.accessibilityLabel ?? ''))).toEqual([]);
  expect(texts(render({ streak: 0, studiedToday: false }))).toContain('0');
});

it('ngọn lửa xám khi hôm nay chưa học, sáng màu lửa khi đã học', () => {
  const { light } = jest.requireActual('@/theme/tokens');
  const flame = () => mockIcon.mock.calls.filter(([i]) => i.name === 'flame').at(-1)![0].color;
  render({ studiedToday: false });
  expect(flame()).toBe(light.lineStrong);
  render({ studiedToday: true });
  expect(flame()).toBe(light.flameIcon);
});
