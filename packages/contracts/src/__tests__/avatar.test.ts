import { describe, expect, it } from 'vitest';
import { patchMeSchema } from '../auth';

const image = 'data:image/jpeg;base64,/9j/4AAQ';

describe('ảnh đại diện', () => {
  it('nhận ảnh nhỏ dạng data URL, null là bỏ ảnh', () => {
    expect(patchMeSchema.parse({ avatarImage: image })).toEqual({ avatarImage: image });
    expect(patchMeSchema.parse({ avatarImage: null })).toEqual({ avatarImage: null });
  });
  it.each([
    'https://x.test/a.jpg',
    'data:image/svg+xml;base64,PHN2Zz4=',
    `data:image/png;base64,${'A'.repeat(50_000)}`,
  ])('từ chối link ngoài, SVG và ảnh quá lớn', (avatarImage) => {
    expect(patchMeSchema.safeParse({ avatarImage }).success).toBe(false);
  });
});
