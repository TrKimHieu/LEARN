import { HIDDEN_TABS, TABS } from '../tabs';

it('thanh tab G6: Học · Ôn tập · Tạo · Thẻ · Tôi', () => {
  expect(TABS.map((t) => [t.name, t.title])).toEqual([
    ['index', 'Học'],
    ['practice', 'Ôn tập'],
    ['create', 'Tạo'],
    ['decks', 'Thẻ'],
    ['progress', 'Tôi'],
  ]);
});

it('Khóa học vẫn là route, chỉ ẩn khỏi thanh tab', () => {
  expect(HIDDEN_TABS).toEqual(['courses']);
});
