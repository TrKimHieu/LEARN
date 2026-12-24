import { describe, expect, it } from 'vitest';
import { mergeUnits } from '../unit-accuracy';

const row = (unitId: string, lessonId: string, correct: number, total: number) => ({
  unitId,
  unitTitle: unitId,
  courseId: 'c',
  lessonId,
  correct,
  total,
});

describe('mergeUnits', () => {
  it('cộng các bài trong chương, giữ thứ tự, chỉ ra bài yếu nhất', () => {
    expect(mergeUnits([row('u1', 'a', 9, 10), row('u1', 'b', 1, 4), row('u2', 'c', 0, 2)])).toEqual(
      [
        {
          unitId: 'u1',
          unitTitle: 'u1',
          courseId: 'c',
          correct: 10,
          total: 14,
          practiceLessonId: 'b',
        },
        {
          unitId: 'u2',
          unitTitle: 'u2',
          courseId: 'c',
          correct: 0,
          total: 2,
          practiceLessonId: 'c',
        },
      ],
    );
  });
});
