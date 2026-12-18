import { HIDDEN_TABS, TABS } from '../tabs';

it('thanh 4 tab: Học · Ôn · Thẻ · Tiến độ (danh sách khoá ở bảng đổi khoá)', () => {
  expect(TABS.map((t) => [t.name, t.title])).toEqual([
    ['index', 'Học'],
    ['practice', 'Ôn'],
    ['decks', 'Thẻ'],
    ['progress', 'Tiến độ'],
  ]);
});

it('màn Khoá học vẫn còn route nhưng ẩn khỏi thanh tab', () => {
  expect(HIDDEN_TABS).toEqual(['courses']);
});
