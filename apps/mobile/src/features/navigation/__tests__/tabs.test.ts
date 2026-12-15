import { HIDDEN_TABS, TABS } from '../tabs';

it('thanh 5 tab: Học · Ôn · Khoá học · Thẻ · Tiến độ (hồ sơ lên avatar trên đầu)', () => {
  expect(TABS.map((t) => [t.name, t.title])).toEqual([
    ['index', 'Học'],
    ['practice', 'Ôn'],
    ['courses', 'Khoá học'],
    ['decks', 'Thẻ'],
    ['progress', 'Tiến độ'],
  ]);
});

it('không còn tab ẩn', () => {
  expect(HIDDEN_TABS).toEqual([]);
});
