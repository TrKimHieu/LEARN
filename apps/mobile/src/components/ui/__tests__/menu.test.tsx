import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { MenuGroup, MenuItem } from '../menu';
import { Sheet } from '../sheet';

jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('../icon', () => ({ Icon: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

function render(el: React.ReactElement): ReactTestRenderer {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(el);
  });
  return r;
}
const button = (r: ReactTestRenderer, label: string) =>
  r.root.findAll((n) => n.props.accessibilityLabel === label && n.props.onPress)[0]!;

it('nhóm: nét ngăn chỉ nằm giữa các dòng đang có; không có dòng nào thì không vẽ', () => {
  const hidden = false;
  const r = render(
    <MenuGroup>
      {hidden && <MenuItem icon="x" label="Ẩn" onPress={jest.fn()} />}
      <MenuItem icon="edit" label="Sửa" onPress={jest.fn()} />
      <MenuItem icon="trash" label="Xoá" tone="bad" onPress={jest.fn()} />
    </MenuGroup>,
  );
  const lines = r.root.findAll((n) => n.props.testID === 'menu-line' && typeof n.type === 'string');
  expect(lines).toHaveLength(1);
  expect(
    render(
      <MenuGroup>{hidden && <MenuItem icon="x" label="A" onPress={jest.fn()} />}</MenuGroup>,
    ).toJSON(),
  ).toBeNull();
});

it('dòng bấm được, dòng khoá thì không', () => {
  const fn = jest.fn();
  const r = render(<MenuItem icon="edit" label="Sửa" onPress={fn} disabled />);
  expect(button(r, 'Sửa').props.disabled).toBe(true);
  act(() => r.update(<MenuItem icon="edit" label="Sửa" onPress={fn} />));
  act(() => button(r, 'Sửa').props.onPress());
  expect(fn).toHaveBeenCalledTimes(1);
});

it('bảng không tiêu đề: chạm thanh kéo thì đóng', () => {
  const close = jest.fn();
  const r = render(
    <Sheet open onClose={close}>
      {null}
    </Sheet>,
  );
  act(() => button(r, 'Đóng').props.onPress());
  expect(close).toHaveBeenCalledTimes(1);
});
