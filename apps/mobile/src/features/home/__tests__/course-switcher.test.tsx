import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { CourseSwitcher } from '../components/course-switcher';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...a: unknown[]) => mockPush(...a),
    navigate: (...a: unknown[]) => mockPush(...a),
  },
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const courses = Array.from({ length: 7 }, (_, i) => ({
  id: `c${i}`,
  title: `Khoá ${i}`,
  updatedAt: `2026-12-0${i + 1}`,
}));
const render = (activeId: string | null) => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(
      <CourseSwitcher
        open
        onClose={jest.fn()}
        courses={courses}
        activeId={activeId}
        onPick={jest.fn()}
      />,
    );
  });
  return r;
};
const press = (r: ReactTestRenderer, label: string) =>
  act(() =>
    r.root
      .find((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')
      .props.onPress(),
  );
const labels = (r: ReactTestRenderer) =>
  r.root
    .findAll((n) => typeof n.props.accessibilityLabel === 'string' && n.props.onPress)
    .map((n) => n.props.accessibilityLabel as string);

beforeEach(() => mockPush.mockClear());

it('liệt kê đủ mọi khoá', () => {
  const l = labels(render('c1'));
  for (const c of courses) expect(l.some((x) => x.startsWith(c.title))).toBe(true);
});

it('Thêm tài liệu vào khoá đang học: mở màn thêm tài liệu của khoá đó', () => {
  const r = render('c1');
  press(r, 'Thêm tài liệu vào Khoá 1');
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/course/new', params: { courseId: 'c1' } });
});

it('chưa có khoá đang học: không có nút thêm tài liệu', () => {
  const l = labels(render(null));
  expect(l.some((x) => x.startsWith('Thêm tài liệu'))).toBe(false);
});

it('chỉ đổi khoá và thêm tài liệu', () => {
  const l = labels(render('c1'));
  expect(l).toContain('Thêm tài liệu vào Khoá 1');
  expect(l.some((x) => x.startsWith('Quản lý'))).toBe(false);
  expect(l).not.toContain('Tạo khoá mới từ tài liệu');
  expect(l).not.toContain('Nhận khoá chia sẻ');
});
