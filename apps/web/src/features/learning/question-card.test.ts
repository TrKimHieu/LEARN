import { describe, expect, it } from 'vitest';
import type { ExerciseRead } from '@learn/contracts';
import { describeCorrectAnswer } from './question-card';

const q = (type: string) =>
  ({
    id: 'q',
    type,
    prompt: 'p',
    options: [],
    points: 1,
    orderIndex: 0,
    payload: null,
  }) as unknown as ExerciseRead['questions'][number];

describe('describeCorrectAnswer — dạng mới', () => {
  it('MATCHING và ORDERING ra chữ', () => {
    expect(describeCorrectAnswer(q('MATCHING'), { pairs: [{ left: 'A', right: '1' }] })).toBe(
      'A → 1',
    );
    expect(describeCorrectAnswer(q('ORDERING'), { order: ['x', 'y'] })).toBe('1. x · 2. y');
  });
});
