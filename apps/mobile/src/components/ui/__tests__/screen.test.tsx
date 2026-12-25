import { useState } from 'react';
import { FlatList, ScrollView, StyleSheet } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { layoutFor } from '@/theme/layout';
import { ListScreen } from '../list-screen';
import { Screen } from '../screen';
import { EmptyState, ErrorState } from '../states';
import { Txt } from '../text';

let mockLayout = layoutFor(844, 390);
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('../../mascot', () => ({ Mascot: () => null }));
jest.mock('../icon', () => ({ Icon: () => null }));
jest.mock('@/theme/layout', () => ({
  ...jest.requireActual('@/theme/layout'),
  useLayout: () => mockLayout,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 0, left: 47, right: 0 }),
}));

let tree: ReactTestRenderer;
beforeEach(() => {
  mockLayout = layoutFor(844, 390);
});
afterEach(() => {
  if (tree) act(() => tree.unmount());
});

function Counter() {
  const [n, setN] = useState(0);
  return <Txt testID="counter" onPress={() => setN(n + 1)}>{`n${n}`}</Txt>;
}

it('pads past the landscape notch and the gutter', () => {
  act(() => {
    tree = create(
      <Screen>
        <Txt>A</Txt>
      </Screen>,
    );
  });
  const scroll = tree.root.findByType(ScrollView);
  const style = StyleSheet.flatten(scroll.props.contentContainerStyle);
  expect(style.paddingLeft).toBe(47 + 32);
  expect(style.paddingRight).toBe(32);
  expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
});

it('caps reading width and centres it', () => {
  act(() => {
    tree = create(
      <Screen width="reading">
        <Txt>A</Txt>
      </Screen>,
    );
  });
  const body = StyleSheet.flatten(tree.root.findByProps({ testID: 'screen-body' }).props.style);
  expect(body).toMatchObject({ maxWidth: 720, alignSelf: 'center', width: '100%' });
});

it('keeps child state across a rotation', () => {
  mockLayout = layoutFor(390, 844);
  act(() => {
    tree = create(
      <Screen>
        <Counter />
      </Screen>,
    );
  });
  act(() => tree.root.findByProps({ testID: 'counter' }).props.onPress());
  expect(JSON.stringify(tree.toJSON())).toContain('n1');
  mockLayout = layoutFor(844, 390);
  act(() =>
    tree.update(
      <Screen>
        <Counter />
      </Screen>,
    ),
  );
  expect(JSON.stringify(tree.toJSON())).toContain('n1');
});

it('covers the status bar only on screens without a native header', () => {
  const cover = () => tree.root.findAllByProps({ testID: 'status-bar-cover' });
  act(() => {
    tree = create(
      <Screen topInset>
        <Txt>A</Txt>
      </Screen>,
    );
  });
  expect(StyleSheet.flatten(cover()[0]!.props.style)).toMatchObject({
    position: 'absolute',
    top: 0,
    height: 24,
  });
  act(() =>
    tree.update(
      <Screen>
        <Txt>A</Txt>
      </Screen>,
    ),
  );
  expect(cover()).toHaveLength(0);
});

const flat = (style: unknown) => StyleSheet.flatten(style as never) as Record<string, unknown>;

it('nội dung vừa khung thì màn đứng yên, chỉ màn kéo để tải lại mới nảy', () => {
  const bounce = () => tree.root.findByType(ScrollView).props.alwaysBounceVertical;
  act(() => {
    tree = create(<Screen>{null}</Screen>);
  });
  expect(bounce()).toBe(false);
  act(() => tree.update(<Screen onRefresh={async () => undefined}>{null}</Screen>));
  expect(bounce()).toBe(true);
});

it.each([
  ['trống', <EmptyState key="e" title="T" />],
  ['lỗi', <ErrorState key="r" title="T" description="D" />],
])('trạng thái %s đứng giữa phần màn còn lại, không đóng khung', (_, state) => {
  act(() => {
    tree = create(<Screen>{state}</Screen>);
  });
  const scroll = tree.root.findByType(ScrollView);
  expect(flat(scroll.props.contentContainerStyle).flexGrow).toBe(1);
  const body = tree.root.findByProps({ testID: 'screen-body' });
  expect(flat(body.props.style).flexGrow).toBe(1);
  const box = flat(tree.root.findByProps({ testID: 'state' }).props.style);
  expect(box).toMatchObject({ flexGrow: 1, justifyContent: 'center' });
  expect(box.borderWidth ?? 0).toBe(0);
});

it('danh sách rỗng: phần đầu giãn hết khung để trạng thái trống đứng giữa', () => {
  const list = (data: string[]) => (
    <ListScreen
      data={data}
      keyOf={(x) => x}
      renderItem={(x) => <Txt>{x}</Txt>}
      header={<EmptyState title="T" />}
    />
  );
  act(() => {
    tree = create(list([]));
  });
  const props = () => tree.root.findByType(FlatList).props;
  expect(flat(props().contentContainerStyle).flexGrow).toBe(1);
  expect(flat(props().ListHeaderComponentStyle).flexGrow).toBe(1);
  act(() => tree.update(list(['a'])));
  expect(props().ListHeaderComponentStyle).toBeUndefined();
});

it('grid: màn rộng xếp nhiều mục một hàng, điện thoại dọc vẫn một cột', () => {
  const show = () =>
    act(() => {
      tree = create(
        <ListScreen
          grid
          data={['a', 'b', 'c']}
          keyOf={(x) => x}
          renderItem={(x, i) => <Txt>{`${i}${x}`}</Txt>}
        />,
      );
    });
  const rows = () => tree.root.findByType(FlatList).props.data;
  const texts = () => tree.root.findAllByType(Txt).map((t) => t.props.children);
  show();
  expect(rows()).toEqual([['a', 'b'], ['c']]);
  expect(texts()).toEqual(['0a', '1b', '2c']);
  act(() => tree.unmount());
  mockLayout = layoutFor(390, 844);
  show();
  expect(rows()).toEqual([['a'], ['b'], ['c']]);
  expect(texts()).toEqual(['0a', '1b', '2c']);
});
