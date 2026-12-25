import { StyleSheet, type ViewStyle } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { monthGrid, StreakCalendar } from '../streak-calendar';

let mockCalendar: Record<string, unknown>;
jest.mock('@/features/study/study-api', () => ({ useStudyCalendar: () => mockCalendar }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const render = () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<StreakCalendar />);
  });
  return r;
};
const labels = (r: ReactTestRenderer) =>
  r.root.findAll((n) => !!n.props.accessibilityLabel).map((n) => n.props.accessibilityLabel);
const button = (r: ReactTestRenderer, label: string) =>
  r.root.findAll((n) => n.props.accessibilityLabel === label && !!n.props.onPress)[0]!;

beforeEach(() => {
  mockCalendar = {
    data: {
      today: '2026-12-25',
      studied: ['2026-12-25', '2026-12-23', '2026-11-30'],
      frozen: ['2026-12-24'],
    },
  };
});

it('lưới tháng bắt đầu thứ Hai, đủ số ngày kể cả tháng Hai nhuận', () => {
  const dec = monthGrid('2026-12'); // 1/12/2026 là thứ Ba
  expect(dec.slice(0, 2)).toEqual([null, '2026-12-01']);
  expect(dec.filter(Boolean)).toHaveLength(31);
  expect(dec.length % 7).toBe(0);
  expect(monthGrid('2028-02').filter(Boolean)).toHaveLength(29);
});

it('đọc được ngày đã học, ngày nghỉ, hôm nay', () => {
  const l = labels(render());
  expect(l).toContain('Ngày 25, hôm nay, đã học');
  expect(l).toContain('Ngày 24, ngày nghỉ');
  expect(l).toContain('Ngày 22, không học');
  expect(l).toContain('Ngày 26');
});

it('lùi tháng được, không tới tháng sau; không lùi quá một năm', () => {
  const r = render();
  expect(JSON.stringify(r.toJSON())).toContain('Tháng 12, 2026');
  expect(button(r, 'Tháng sau').props.disabled).toBe(true);
  act(() => button(r, 'Tháng trước').props.onPress());
  expect(JSON.stringify(r.toJSON())).toContain('Tháng 11, 2026');
  expect(labels(r)).toContain('Ngày 30, đã học');
  for (let i = 0; i < 10; i++) act(() => button(r, 'Tháng trước').props.onPress());
  expect(JSON.stringify(r.toJSON())).toContain('Tháng 1, 2026');
  expect(button(r, 'Tháng trước').props.disabled).toBe(true);
});

it('không tải được: báo lỗi có Thử lại, không vẽ lịch trống như chưa từng học', () => {
  mockCalendar = { data: undefined, isLoading: false, error: new Error('x'), refetch: jest.fn() };
  const r = render();
  expect(JSON.stringify(r.toJSON())).toContain('Không tải được lịch học');
  expect(labels(r)).not.toContain('Ngày 1, không học');
});

it('ngày liền nhau nối thành một dải bo hai đầu; ngày nghỉ nằm trong dải, ngày lẻ thành chấm tròn', () => {
  mockCalendar.data = {
    today: '2026-12-25',
    // 21 là thứ Hai; 20 là Chủ nhật nên dải ngắt theo hàng.
    studied: ['2026-12-25', '2026-12-23', '2026-12-21', '2026-12-20', '2026-12-10'],
    frozen: ['2026-12-24', '2026-12-22'],
  };
  const r = render();
  /** Mỗi đầu của ngày: `true` là đầu bo (không nối sang ngày bên cạnh). */
  const ends = (day: string) => {
    const band = r.root.findAll((n) => n.props.testID === `band-2026-12-${day}`)[0]!;
    return band.props.children.map(
      (half: { props: { style: ViewStyle } }) =>
        !StyleSheet.flatten(half.props.style)?.backgroundColor,
    );
  };
  expect(ends('21')).toEqual([true, false]);
  expect(ends('22')).toEqual([false, false]);
  expect(ends('24')).toEqual([false, false]);
  expect(ends('25')).toEqual([false, true]);
  expect(ends('20')).toEqual([true, true]);
  expect(ends('10')).toEqual([true, true]);
  expect(ends('11')).toEqual([true, true]);
});
