import { describe, expect, it } from 'vitest';
import { coursePathSchema, pathUnitSchema } from '../path';

describe('coursePathSchema', () => {
  it('nhận khoá rỗng và chương có bài', () => {
    expect(coursePathSchema.parse({ courseId: 'c', units: [] }).units).toEqual([]);
    const unit = {
      id: 'u',
      title: 'Chương 1',
      orderIndex: 0,
      status: 'READY',
      guidebookMd: null,
      lessons: [],
      completedCount: 0,
      lessonCount: 0,
      mastered: false,
    };
    expect(coursePathSchema.parse({ courseId: 'c', units: [unit] }).units[0]!.status).toBe('READY');
    expect(() => pathUnitSchema.parse({ ...unit, status: 'DONE' })).toThrow();
  });
});
