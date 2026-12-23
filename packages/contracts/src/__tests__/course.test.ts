import { describe, expect, it } from 'vitest';
import { courseCode, patchCourseSchema } from '../course';

describe('courseCode', () => {
  it.each([
    ['IE104 - Internet và công nghệ Web', 'IE104'],
    ['Công nghệ đa nền tảng (IE307.R11)', 'IE307'],
    ['ie104 web', 'IE104'],
    ['Lập trình TypeScript', 'LTT'],
    ['Tiếng Anh giao tiếp nơi công sở', 'TAGT'],
    ['09 - Đại số', 'ĐS'],
    ['Git', 'GIT'],
    ['Photoshop', 'PHOT'],
    ['123', 'KH'],
  ])('%s → %s', (title, code) => expect(courseCode(title)).toBe(code));
});

describe('patchCourseSchema: tên viết tắt và ảnh', () => {
  it('cắt khoảng trắng; để trống là quay về tự rút', () => {
    expect(patchCourseSchema.parse({ code: ' IE104 ' }).code).toBe('IE104');
    expect(patchCourseSchema.parse({ code: '  ' }).code).toBeNull();
    expect(patchCourseSchema.parse({ code: null }).code).toBeNull();
    expect(patchCourseSchema.parse({ title: 'x' })).not.toHaveProperty('code');
  });
  it('tối đa 8 ký tự', () =>
    expect(patchCourseSchema.safeParse({ code: 'A'.repeat(9) }).success).toBe(false));

  const png = 'data:image/png;base64,iVBORw0KGgo=';
  it('ảnh: chỉ nhận data URL ảnh nhỏ', () => {
    expect(patchCourseSchema.parse({ coverImage: png }).coverImage).toBe(png);
    expect(patchCourseSchema.parse({ coverImage: null }).coverImage).toBeNull();
    for (const bad of [
      'https://example.com/a.png',
      'data:image/svg+xml;base64,PHN2Zz4=',
      'data:text/html;base64,PHN2Zz4=',
      `data:image/png;base64,${'A'.repeat(60_000)}`,
    ])
      expect(patchCourseSchema.safeParse({ coverImage: bad }).success).toBe(false);
  });
});
