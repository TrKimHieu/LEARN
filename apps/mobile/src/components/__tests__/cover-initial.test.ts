import { coverInitial } from '../course-cover';

jest.mock('@/theme/theme', () => ({ usePalette: () => null }));

it('lấy chữ cái đầu tiên, bỏ qua số và dấu', () => {
  expect(coverInitial('09 - Performance')).toBe('P');
  expect(coverInitial('  đại số')).toBe('Đ');
  expect(coverInitial('101')).toBe('L');
});
