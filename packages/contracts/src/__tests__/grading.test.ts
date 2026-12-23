import { describe, expect, it } from 'vitest';
import { gradeWithKey } from '../grading';

const Q = 'q';

describe('gradeWithKey: chấm bằng đáp án công khai, dùng chung máy chủ và app offline', () => {
  it('trắc nghiệm so optionId; thiếu đáp án đúng thì luôn sai', () => {
    const a = { type: 'MULTIPLE_CHOICE' as const, questionId: Q, optionId: 'o1' };
    expect(gradeWithKey('MULTIPLE_CHOICE', { optionId: 'o1' }, a)).toBe(true);
    expect(gradeWithKey('MULTIPLE_CHOICE', { optionId: 'o2' }, a)).toBe(false);
    expect(gradeWithKey('MULTIPLE_CHOICE', { optionId: null }, a)).toBe(false);
  });

  it('điền từ khớp đúng sau chuẩn hoá; trả lời ngắn cho sai lệch nhỏ', () => {
    const key = { acceptable: ['quang hợp ở lá'] };
    const say = (type: 'FILL_BLANK' | 'SHORT_ANSWER', text: string) =>
      gradeWithKey(type, key, { type, questionId: Q, text });
    expect(say('FILL_BLANK', ' Quang Hop o la. ')).toBe(true);
    expect(say('FILL_BLANK', 'quang hop o lo')).toBe(false);
    expect(say('SHORT_ANSWER', 'quang hop o lo')).toBe(true);
  });

  it('đúng/sai, nối cặp, sắp thứ tự', () => {
    expect(
      gradeWithKey(
        'TRUE_FALSE',
        { value: false },
        { type: 'TRUE_FALSE', questionId: Q, value: false },
      ),
    ).toBe(true);
    const pairs = [
      { left: 'a', right: '1' },
      { left: 'b', right: '2' },
    ];
    expect(
      gradeWithKey(
        'MATCHING',
        { pairs },
        { type: 'MATCHING', questionId: Q, pairs: [...pairs].reverse() },
      ),
    ).toBe(true);
    const order = (o: string[]) =>
      gradeWithKey(
        'ORDERING',
        { order: ['x', 'y'] },
        { type: 'ORDERING', questionId: Q, order: o },
      );
    expect(order(['x', 'y'])).toBe(true);
    expect(order(['y', 'x'])).toBe(false);
  });

  it('sai loại câu hoặc đáp án hỏng thì tính sai, không ném lỗi', () => {
    const a = { type: 'TRUE_FALSE' as const, questionId: Q, value: true };
    expect(gradeWithKey('MULTIPLE_CHOICE', { optionId: 'o1' }, a)).toBe(false);
    expect(gradeWithKey('TRUE_FALSE', null, a)).toBe(false);
    expect(gradeWithKey('LẠ', {}, a)).toBe(false);
  });
});
