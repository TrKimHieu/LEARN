import { layoutFor } from '../layout';

it.each([
  [320, 640, 'compact', 1, 16, false, false], // chia đôi Android hẹp
  [390, 844, 'compact', 1, 16, false, false], // điện thoại dọc
  [844, 390, 'expanded', 2, 32, true, true], // điện thoại ngang
  [600, 960, 'medium', 1, 24, false, false], // máy tính bảng nhỏ dọc
  [744, 1133, 'medium', 2, 24, false, false], // iPad mini dọc
  [1194, 834, 'expanded', 3, 32, true, false], // iPad ngang
])('layoutFor(%i, %i)', (w, h, windowClass, columns, gutter, landscape, shortHeight) => {
  expect(layoutFor(w, h)).toEqual({
    windowClass,
    columns,
    gutter,
    landscape,
    shortHeight,
  });
});

it('treats the 600 and 840 boundaries as the larger class', () => {
  expect(layoutFor(599, 900).windowClass).toBe('compact');
  expect(layoutFor(600, 900).windowClass).toBe('medium');
  expect(layoutFor(840, 900).windowClass).toBe('expanded');
});
