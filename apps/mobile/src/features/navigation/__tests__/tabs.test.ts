import { HIDDEN_TABS, TABS } from '../tabs';

it('thanh tab G7: Học · Ôn · Thẻ · Tôi', () => {
  expect(TABS.map((t) => [t.name, t.title])).toEqual([
    ['index', 'Học'],
    ['practice', 'Ôn'],
    ['decks', 'Thẻ'],
    ['progress', 'Tôi'],
  ]);
});

it('không còn tab ẩn', () => {
  expect(HIDDEN_TABS).toEqual([]);
});
