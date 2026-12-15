import { summaryMascot, unitMasteredFor } from '../summary-mascot';

it('tổng kết bài: celebrate khi chương vừa thành thạo, proud khi đạt, confused khi chưa đạt', () => {
  expect(summaryMascot(true, true)).toBe('celebrate');
  expect(summaryMascot(true, false)).toBe('proud');
  expect(summaryMascot(false, true)).toBe('confused');
});

it('unitMasteredFor: chương chứa bài này đã mastered chưa (thiếu dữ liệu = false)', () => {
  const path = {
    courseId: 'c',
    units: [
      { id: 'u1', mastered: true, lessons: [{ id: 'a' }] },
      { id: 'u2', mastered: false, lessons: [{ id: 'b' }] },
    ],
  };
  expect(unitMasteredFor(path, 'a')).toBe(true);
  expect(unitMasteredFor(path, 'b')).toBe(false);
  expect(unitMasteredFor(undefined, 'a')).toBe(false);
});
