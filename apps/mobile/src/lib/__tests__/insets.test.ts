import { dropFlatSide } from '../insets';

const iphone11 = { top: 0, bottom: 21, left: 48, right: 48 };

test('iPhone xoay ngang: chỉ bên có tai thỏ còn lề', () => {
  expect(dropFlatSide(iphone11, 'left')).toMatchObject({ left: 48, right: 0 });
  expect(dropFlatSide(iphone11, 'right')).toMatchObject({ left: 0, right: 48 });
});

test('chưa biết phía nào, hoặc máy đã báo lề một bên, thì giữ nguyên', () => {
  expect(dropFlatSide(iphone11, null)).toEqual(iphone11);
  const android = { ...iphone11, right: 0 };
  expect(dropFlatSide(android, 'right')).toEqual(android);
});
