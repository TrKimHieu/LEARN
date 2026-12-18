import { describe, expect, it, vi } from 'vitest';
import { cosine, fuzzyMatch, matchAnswer, verdictOf } from '../answer-match';

describe('fuzzyMatch (lớp 1)', () => {
  it('khớp khi chỉ khác dấu, hoa thường, dấu câu cuối', () => {
    expect(fuzzyMatch('Dao động điều hoà.', ['dao dong dieu hoa'])).toBe(true);
  });
  it('chịu được lỗi nhận giọng nhỏ ở câu dài', () => {
    expect(fuzzyMatch('dao dong dieu hao', ['dao dong dieu hoa'])).toBe(true);
  });
  it('từ ngắn phải khớp đúng, không đoán', () => {
    expect(fuzzyMatch('cat', ['car'])).toBe(false);
  });
  it('khác hẳn thì không khớp', () => {
    expect(fuzzyMatch('quang hop', ['ho hap te bao'])).toBe(false);
  });
  it('câu trả lời rỗng không khớp', () => {
    expect(fuzzyMatch('  ', ['a'])).toBe(false);
  });
});

describe('verdictOf (ngưỡng lớp 2)', () => {
  it('chia 3 vùng theo 0,85 và 0,6', () => {
    expect(verdictOf(0.9)).toBe('match');
    expect(verdictOf(0.7)).toBe('close');
    expect(verdictOf(0.5)).toBe('miss');
  });
});

describe('cosine', () => {
  it('cùng hướng = 1, vuông góc = 0', () => {
    expect(cosine([1, 2], [2, 4])).toBeCloseTo(1);
    expect(cosine([1, 0], [0, 1])).toBeCloseTo(0);
  });
});

describe('matchAnswer', () => {
  it('lớp 1 khớp thì không gọi embedding', async () => {
    const embed = vi.fn();
    expect(await matchAnswer('dao dong dieu hoa', 'Dao động điều hoà', embed)).toEqual({
      verdict: 'match',
      similarity: 1,
    });
    expect(embed).not.toHaveBeenCalled();
  });
  it('lớp 1 trượt thì dùng độ giống vector', async () => {
    const embed = vi.fn(async () => [
      [1, 0],
      [0.8, 0.6],
    ]);
    const r = await matchAnswer('chuyển hoá năng lượng ánh sáng', 'quang hợp', embed);
    expect(r.verdict).toBe('close');
    expect(r.similarity).toBeCloseTo(0.8);
  });
  it('không có embedding (chưa cấu hình hoặc lỗi) thì là miss, similarity null', async () => {
    expect(await matchAnswer('abc xyz', 'quang hợp', async () => null)).toEqual({
      verdict: 'miss',
      similarity: null,
    });
  });
});
