import { isMilestone, markOf, praise } from '../verdict';

describe('markOf', () => {
  it('chưa chấm thì không tô gì', () => {
    expect(markOf(undefined, true, true)).toBeUndefined();
  });
  it('đúng: chỉ tô ô đã chọn', () => {
    const v = { isCorrect: true, correctAnswer: null };
    expect(markOf(v, true, false)).toBe('ok');
    expect(markOf(v, false, false)).toBeUndefined();
  });
  it('sai: ô đã chọn đỏ, đáp án đúng xanh', () => {
    const v = { isCorrect: false, correctAnswer: {} };
    expect(markOf(v, true, false)).toBe('bad');
    expect(markOf(v, false, true)).toBe('ok');
    expect(markOf(v, false, false)).toBeUndefined();
  });
  it('sai một phần: cặp đã nối đúng vẫn xanh', () => {
    expect(markOf({ isCorrect: false, correctAnswer: {} }, true, true)).toBe('ok');
  });
});

it('mốc chuỗi: 3, rồi mỗi 5 câu', () => {
  expect([1, 2, 3, 4, 5, 6, 10, 15].filter(isMilestone)).toEqual([3, 5, 10, 15]);
});

it('lời khen đổi theo lượt, tới mốc thì nói số câu liên tiếp', () => {
  expect(praise(0, 1)).toBe('Chính xác!');
  expect(praise(1, 2)).not.toBe(praise(0, 1));
  expect(praise(2, 3)).toBe('3 câu đúng liên tiếp!');
});
