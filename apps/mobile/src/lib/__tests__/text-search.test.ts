import { matchesSearch } from '../text-search';

it('tìm không cần dấu, hoa thường hay đúng thứ tự từ', () => {
  expect(matchesSearch('Sinh học Đại cương', 'sinh hoc')).toBe(true);
  expect(matchesSearch('Sinh học Đại cương', 'dai  SINH')).toBe(true);
  expect(matchesSearch('Sinh học', '')).toBe(true);
  expect(matchesSearch('Sinh học', 'toán')).toBe(false);
});
