import { describe, expect, it } from 'vitest';
import { periodFor } from '../usage.service';

describe('periodFor', () => {
  it('window day: theo ngày UTC, qua nửa đêm là kỳ mới', () => {
    expect(periodFor('day', new Date('2026-12-16T23:59:59Z'))).toBe('2026-12-16');
    expect(periodFor('day', new Date('2026-12-17T00:00:00Z'))).toBe('2026-12-17');
  });
  it('window month (và mặc định) giữ khoá tháng như cũ', () => {
    expect(periodFor('month', new Date('2026-12-16T10:00:00Z'))).toBe('2026-12');
    expect(periodFor('total', new Date('2026-01-02T10:00:00Z'))).toBe('2026-01');
  });
});
