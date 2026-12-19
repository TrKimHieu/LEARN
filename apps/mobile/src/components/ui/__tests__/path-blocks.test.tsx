import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { LessonNode } from '../lesson-node';
import { StatChip } from '../stat-chip';
import { UnitHeader } from '../unit-header';

jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('../icon', () => ({ Icon: () => null }));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

function render(el: React.ReactElement): ReactTestRenderer {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(el);
  });
  return r;
}
const texts = (r: ReactTestRenderer) =>
  r.root
    .findAll((n) => typeof n.props.children === 'string' || typeof n.props.children === 'number')
    .map((n) => String(n.props.children));
const byLabel = (r: ReactTestRenderer, label: string): ReactTestInstance =>
  r.root.find((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');
const byText = (r: ReactTestRenderer, t: string) =>
  r.root.find(
    (n) =>
      typeof n.props.onPress === 'function' && n.findAll((c) => c.props.children === t).length > 0,
  );

describe('LessonNode', () => {
  it('nhãn theo trạng thái, bấm gọi onPress', () => {
    const fn = jest.fn();
    const r = render(<LessonNode kind="cracked" position={3} title="Ti thể" onPress={fn} />);
    act(() => byLabel(r, 'Bài 3: Ti thể, cần ôn lại').props.onPress());
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('bài chưa học hiện số thứ tự', () => {
    const r = render(<LessonNode kind="new" position={5} title="D" onPress={() => {}} />);
    expect(texts(r)).toContain('5');
  });
});

describe('UnitHeader', () => {
  it('đang sinh: "Đang tạo bài…", không có nút tạo', () => {
    const r = render(
      <UnitHeader title="Chương 2" done={0} total={0} status="GENERATING" mastered={false} />,
    );
    expect(texts(r)).toContain('Đang tạo bài…');
    expect(texts(r)).not.toContain('Tạo chương này');
  });
  it('chưa sinh: nút "Tạo chương này" gọi onGenerate', () => {
    const fn = jest.fn();
    const r = render(
      <UnitHeader
        title="Chương 2"
        done={0}
        total={0}
        status="PENDING"
        mastered={false}
        onGenerate={fn}
      />,
    );
    act(() => byText(r, 'Tạo chương này').props.onPress());
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('tạo lỗi: hiện lý do ngay dưới tên chương', () => {
    const r = render(
      <UnitHeader
        title="Chương 2"
        done={0}
        total={0}
        status="PENDING"
        mastered={false}
        onGenerate={() => undefined}
        error="Mất kết nối"
      />,
    );
    expect(texts(r)).toContain('Mất kết nối');
  });
  it('sẵn sàng: hiện tiến độ', () => {
    const r = render(
      <UnitHeader title="Chương 1" done={4} total={5} status="READY" mastered={false} />,
    );
    expect(texts(r)).toContain('4/5 bài');
  });
});

describe('StatChip', () => {
  it('nhãn truy cập và giá trị', () => {
    const r = render(<StatChip icon="flame" value={12} label="Chuỗi 12 ngày" />);
    expect(
      r.root.findAll((n) => n.props.accessibilityLabel === 'Chuỗi 12 ngày').length,
    ).toBeGreaterThan(0);
    expect(texts(r)).toContain('12');
  });
});
