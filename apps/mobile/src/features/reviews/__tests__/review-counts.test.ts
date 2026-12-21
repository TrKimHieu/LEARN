import { reviewCounts } from '../review-counts';

it('hàng đợi của máy chủ đã gồm thẻ: không đếm thẻ hai lần', () => {
  expect(reviewCounts({ mistakes: 8, due: 28, cards: 9 })).toEqual({ questions: 19, total: 36 });
});

it('chưa đọc được hàng đợi thì vẫn tính thẻ đến hạn', () => {
  expect(reviewCounts({ mistakes: 0, due: 0, cards: 9 })).toEqual({ questions: 0, total: 9 });
});
