import { afterEach, describe, expect, it, vi } from 'vitest';
import { GA_ID_PATTERN, track } from './analytics';

afterEach(() => {
  delete (globalThis as { gtag?: unknown }).gtag;
});

describe('analytics', () => {
  it('track là no-op khi chưa có gtag', () => {
    expect(() => track('login')).not.toThrow();
  });

  it('track gọi gtag với tên sự kiện và tham số', () => {
    const gtag = vi.fn();
    (globalThis as { gtag?: unknown }).gtag = gtag;
    track('course_created', { source: 'web' });
    expect(gtag).toHaveBeenCalledWith('event', 'course_created', { source: 'web' });
  });

  it('chỉ nhận Measurement ID đúng dạng', () => {
    expect(GA_ID_PATTERN.test('G-ABC123XYZ9')).toBe(true);
    expect(GA_ID_PATTERN.test("G-X');alert(1);//")).toBe(false);
    expect(GA_ID_PATTERN.test('UA-12345-1')).toBe(false);
    expect(GA_ID_PATTERN.test('')).toBe(false);
  });
});
