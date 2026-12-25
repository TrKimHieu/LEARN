import type { CoursePath } from '@learn/contracts';
import {
  anyGenerating,
  bannerUnit,
  courseFinished,
  nextLessonId,
  pathMascot,
  pickActiveCourse,
  pathCurve,
} from '../path-logic';

const C = (id: string, updatedAt: string) => ({ id, updatedAt });
const L = (
  id: string,
  progressStatus: 'COMPLETED' | 'NOT_STARTED',
  strength: number | null = null,
) =>
  ({
    id,
    title: id,
    orderIndex: 0,
    status: 'PUBLISHED',
    exerciseCount: 1,
    confidence: 'HIGH',
    progressStatus,
    bestScore: null,
    strength,
  }) as CoursePath['units'][number]['lessons'][number];
const U = (
  id: string,
  lessons: CoursePath['units'][number]['lessons'],
  status: 'READY' | 'GENERATING' = 'READY',
) => ({
  id,
  title: id,
  orderIndex: 0,
  status,
  guidebookMd: null,
  lessons,
  completedCount: 0,
  lessonCount: lessons.length,
  mastered: false,
});

describe('pickActiveCourse', () => {
  const courses = [C('a', '2026-12-01'), C('b', '2026-12-05')];
  it('ưu tiên prefs nếu còn trong danh sách', () =>
    expect(pickActiveCourse('a', courses)).toBe('a'));
  it('prefs mất quyền/không có: khoá sửa gần nhất', () => {
    expect(pickActiveCourse('gone', courses)).toBe('b');
    expect(pickActiveCourse(null, courses)).toBe('b');
  });
  it('không có khoá: null', () => expect(pickActiveCourse(null, [])).toBeNull());
});

describe('nextLessonId', () => {
  it('bài đầu chưa hoàn thành theo thứ tự chương rồi bài', () => {
    const path = {
      courseId: 'c',
      units: [
        U('u1', [L('a', 'COMPLETED', 0.9), L('b', 'NOT_STARTED')]),
        U('u2', [L('c', 'NOT_STARTED')]),
      ],
    };
    expect(nextLessonId(path)).toBe('b');
  });
  it('xong hết: bài strength thấp nhất', () => {
    const path = {
      courseId: 'c',
      units: [U('u1', [L('a', 'COMPLETED', 0.9), L('b', 'COMPLETED', 0.3)])],
    };
    expect(nextLessonId(path)).toBe('b');
  });
  it('không có bài: null', () => expect(nextLessonId({ courseId: 'c', units: [] })).toBeNull());
});

it('pathCurve uốn theo hình sin, 8 bài một chu kỳ', () => {
  expect([0, 1, 2, 3, 4, 6, 8].map(pathCurve)).toEqual([0, -0.71, -1, -0.71, 0, 1, 0]);
});

it('anyGenerating: có chương đang tạo thì hỏi lại', () => {
  expect(anyGenerating({ courseId: 'c', units: [U('u', [], 'GENERATING')] })).toBe(true);
  expect(anyGenerating({ courseId: 'c', units: [U('u', [])] })).toBe(false);
});

describe('pathMascot', () => {
  it('có chuỗi mà hôm nay chưa học: sleeping', () => {
    expect(pathMascot({ activeStreak: 3, lastStudyDay: '2026-12-09' }, '2026-12-10')).toBe(
      'sleeping',
    );
  });
  it('đã học hôm nay, chưa có chuỗi, hoặc thiếu dữ liệu: idle', () => {
    expect(pathMascot({ activeStreak: 3, lastStudyDay: '2026-12-10' }, '2026-12-10')).toBe('happy');
    expect(pathMascot({ activeStreak: 7, lastStudyDay: '2026-12-10' }, '2026-12-10')).toBe('proud');
    expect(pathMascot({ activeStreak: 0, lastStudyDay: '2026-12-01' }, '2026-12-10')).toBe('bored');
    expect(pathMascot({ activeStreak: 0, lastStudyDay: null }, '2026-12-10')).toBe('idle');
    expect(pathMascot(undefined, '2026-12-10')).toBe('idle');
  });
});

describe('bannerUnit', () => {
  it('unit chứa bài kế tiếp, số đếm từ 1', () => {
    const path = {
      courseId: 'c',
      units: [
        U('u1', [L('a', 'COMPLETED')]),
        U('u2', [L('b', 'COMPLETED'), L('c', 'NOT_STARTED'), L('d', 'NOT_STARTED')]),
      ],
    } as CoursePath;
    expect(bannerUnit(path)).toEqual({
      unitIndex: 2,
      title: 'u2',
      lessonIndex: 2,
      lessonCount: 3,
      guidebookMd: null,
    });
  });
  it('lộ trình rỗng: null', () => {
    expect(bannerUnit({ courseId: 'c', units: [] })).toBeNull();
  });
});

describe('courseFinished', () => {
  const path = (...units: unknown[]) => ({ courseId: 'c', units }) as CoursePath;
  it('mọi chương có bài và bài nào cũng xong', () => {
    expect(courseFinished(path(U('a', [L('1', 'COMPLETED')]), U('b', [L('2', 'COMPLETED')])))).toBe(
      true,
    );
  });
  it('còn bài chưa học, còn chương chưa tạo, hoặc khoá trống: chưa hết', () => {
    expect(courseFinished(path(U('a', [L('1', 'COMPLETED'), L('2', 'NOT_STARTED')])))).toBe(false);
    expect(courseFinished(path(U('a', [L('1', 'COMPLETED')]), U('b', [])))).toBe(false);
    expect(courseFinished(path())).toBe(false);
  });
});
