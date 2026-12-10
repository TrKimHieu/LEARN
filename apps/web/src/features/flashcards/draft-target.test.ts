import { describe, expect, it } from 'vitest';
import { defaultDeckTitle, groupDecks } from './draft-target';

describe('defaultDeckTitle', () => {
  it('lấy tên khoá', () => {
    expect(defaultDeckTitle('Mạng máy tính chương 4')).toBe('Mạng máy tính chương 4');
  });
  it('không có khoá', () => {
    expect(defaultDeckTitle(null)).toBe('Bộ thẻ mới');
  });
});

describe('groupDecks', () => {
  it('tách bộ theo khoá và bộ riêng, giữ thứ tự', () => {
    const decks = [
      { id: 'a', courseId: 'c1' },
      { id: 'b', courseId: null },
      { id: 'c', courseId: 'c2' },
    ];
    const g = groupDecks(decks);
    expect(g.byCourse.map((d) => d.id)).toEqual(['a', 'c']);
    expect(g.personal.map((d) => d.id)).toEqual(['b']);
  });
});
