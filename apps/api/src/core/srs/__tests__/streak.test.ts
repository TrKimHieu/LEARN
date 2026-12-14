import { describe, expect, it } from 'vitest';
import { computeStreak, MAX_FREEZES } from '../streak';

const S = (...d: string[]) => new Set(d);
const base = { frozen: S(), freezes: 0, lastAwardDay: null, today: '2026-12-10' };

describe('computeStreak', () => {
  it('không freeze: giống cách cũ (hôm nay chưa học vẫn giữ chuỗi tới hôm qua)', () => {
    const r = computeStreak({ ...base, studied: S('2026-12-09', '2026-12-08') });
    expect(r).toMatchObject({ streak: 2, newlyFrozen: [], freezes: 0 });
    expect(computeStreak({ ...base, studied: S('2026-12-07') }).streak).toBe(0);
  });
  it('lỗ 1 ngày, có freeze: tự lấp, chuỗi nối qua', () => {
    const r = computeStreak({
      ...base,
      freezes: 1,
      studied: S('2026-12-10', '2026-12-08', '2026-12-07'),
    });
    expect(r).toMatchObject({ streak: 4, newlyFrozen: ['2026-12-09'], freezes: 0 });
  });
  it('lỗ ngay hôm qua khi hôm nay chưa học: lấp hôm qua', () => {
    const r = computeStreak({ ...base, freezes: 1, studied: S('2026-12-08') });
    expect(r).toMatchObject({ streak: 2, newlyFrozen: ['2026-12-09'] });
  });
  it('lỗ dài hơn số freeze: không tiêu freeze nào, chuỗi đứt', () => {
    const r = computeStreak({ ...base, freezes: 1, studied: S('2026-12-10', '2026-12-07') });
    expect(r).toMatchObject({ streak: 1, newlyFrozen: [], freezes: 1 });
  });
  it('ngày đã freeze trước đó tính là có học, không tiêu thêm', () => {
    const r = computeStreak({
      ...base,
      frozen: S('2026-12-09'),
      studied: S('2026-12-10', '2026-12-08'),
    });
    expect(r).toMatchObject({ streak: 3, newlyFrozen: [] });
  });
  it('không lấp lỗ trước ngày học đầu tiên', () => {
    const r = computeStreak({ ...base, freezes: 2, studied: S('2026-12-10') });
    expect(r).toMatchObject({ streak: 1, newlyFrozen: [], freezes: 2 });
  });
  it('chạm 7 ngày: +1 freeze một lần, tối đa 2', () => {
    const week = ['04', '05', '06', '07', '08', '09', '10'].map((d) => `2026-12-${d}`);
    const r = computeStreak({ ...base, studied: S(...week) });
    expect(r).toMatchObject({ streak: 7, freezes: 1, lastAwardDay: '2026-12-10' });
    expect(
      computeStreak({ ...base, studied: S(...week), lastAwardDay: '2026-12-10' }).freezes,
    ).toBe(0);
    expect(computeStreak({ ...base, studied: S(...week), freezes: MAX_FREEZES }).freezes).toBe(
      MAX_FREEZES,
    );
  });
  it('freeze nhận sau không vá lỗ cũ (không hồi sinh chuỗi đã đứt)', () => {
    const days = ['12', '13', '14', '15', '16', '17', '18'].map((d) => `2026-12-${d}`);
    const r = computeStreak({
      ...base,
      today: '2026-12-18',
      studied: S('2026-12-10', ...days),
      freezes: 1,
      lastAwardDay: '2026-12-18',
    });
    expect(r).toMatchObject({ streak: 7, newlyFrozen: [], freezes: 1 });
  });
});
