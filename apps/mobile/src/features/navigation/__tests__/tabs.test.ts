import { HIDDEN_TABS, TABS } from '../tabs';

it('thanh tab: Học · Khoá · Ôn · Thẻ · Tiến độ', () => {
  expect(TABS.map((t) => [t.name, t.title])).toEqual([
    ['index', 'Học'],
    ['courses', 'Khoá'],
    ['practice', 'Ôn'],
    ['decks', 'Thẻ'],
    ['progress', 'Tiến độ'],
    ['me', 'Hồ sơ'],
  ]);
});

it('không còn tab ẩn', () => {
  expect(HIDDEN_TABS).toEqual([]);
});
