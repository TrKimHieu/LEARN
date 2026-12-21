import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { LessonNode } from '../lesson-node';
import { StatChip } from '../stat-chip';
import { UnitHeader } from '../unit-header';

jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('../icon', () => ({ Icon: () => null }));
jest.mock('@/components/mascot', () => ({ Mascot: (p: { state: string }) => `mascot:${p.state}` }));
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
  const gen = { progress: 40, queued: false, stuck: false, error: null, missing: 0 };
  const header = (props: Partial<React.ComponentProps<typeof UnitHeader>>) =>
    render(
      <UnitHeader
        title="Chương 2"
        done={0}
        total={0}
        status="GENERATING"
        mastered={false}
        onGenerate={() => undefined}
        {...props}
      />,
    );
  const json = (r: ReactTestRenderer) => JSON.stringify(r.toJSON());

  it('đang tạo: linh vật làm việc và thanh tiến độ', () => {
    const r = header({ generation: gen });
    expect(json(r)).toContain('mascot:working');
    expect(r.root.findAll((n) => n.props['aria-valuenow'] === 40).length).toBeGreaterThan(0);
  });
  it('xếp hàng hoặc vừa bấm: linh vật đang nghĩ', () => {
    expect(json(header({ generation: { ...gen, queued: true } }))).toContain('mascot:thinking');
    expect(json(header({ status: 'PENDING', generating: true }))).toContain('mascot:thinking');
  });
  it('kẹt quá hạn: có nút Thử lại', () => {
    const fn = jest.fn();
    const r = header({ generation: { ...gen, stuck: true }, onGenerate: fn });
    act(() => byText(r, 'Thử lại').props.onPress());
    expect(fn).toHaveBeenCalled();
  });
  it('lỗi: lý do từ máy chủ và nút Thử lại', () => {
    const r = header({ status: 'FAILED', generation: { ...gen, error: 'Hết giờ.' } });
    expect(texts(r)).toEqual(expect.arrayContaining(['Hết giờ.', 'Thử lại']));
  });
  it('xong một phần: báo số phần thiếu', () => {
    const r = header({ status: 'READY', generation: { ...gen, missing: 2 } });
    expect(texts(r)).toContain('Còn 2 phần chưa sinh được');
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
