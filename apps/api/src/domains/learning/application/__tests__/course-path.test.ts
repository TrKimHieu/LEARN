import { describe, expect, it } from 'vitest';
import { buildCoursePath, type PathLessonRow, type PathUnitRow } from '../course-path';

const L = (
  id: string,
  unitId: string | null,
  orderInUnit: number,
  orderIndex = orderInUnit,
  progressStatus: PathLessonRow['progressStatus'] = 'NOT_STARTED',
): PathLessonRow => ({
  id,
  title: id,
  orderIndex,
  status: 'PUBLISHED',
  exerciseCount: 1,
  confidence: 'HIGH',
  progressStatus,
  bestScore: null,
  unitId,
  orderInUnit,
});
const U = (id: string, orderIndex: number): PathUnitRow => ({
  id,
  title: id,
  orderIndex,
  status: 'READY',
  guidebookMd: null,
});

describe('buildCoursePath', () => {
  it('khoá rỗng trả units rỗng', () => {
    expect(buildCoursePath('c', [], [])).toEqual({ courseId: 'c', units: [] });
  });

  it('sắp chương theo orderIndex, bài theo orderInUnit rồi orderIndex', () => {
    const p = buildCoursePath(
      'c',
      [U('u2', 1), U('u1', 0)],
      [L('b', 'u1', 1), L('a', 'u1', 0), L('x', 'u2', 0, 5), L('y', 'u2', 0, 4)],
    );
    expect(p.units.map((u) => u.id)).toEqual(['u1', 'u2']);
    expect(p.units[0]!.lessons.map((l) => l.id)).toEqual(['a', 'b']);
    expect(p.units[1]!.lessons.map((l) => l.id)).toEqual(['y', 'x']);
  });

  it('bài không có (hoặc sai) unitId vào chương đầu; không có chương thì tạo chương ảo "default"', () => {
    const p1 = buildCoursePath('c', [U('u1', 0)], [L('a', null, 0), L('b', 'gone', 1)]);
    expect(p1.units[0]!.lessons.map((l) => l.id)).toEqual(['a', 'b']);
    const p2 = buildCoursePath('c', [], [L('a', null, 0)]);
    expect(p2.units).toHaveLength(1);
    expect(p2.units[0]).toMatchObject({
      id: 'default',
      title: 'Chương 1',
      status: 'READY',
      lessonCount: 1,
    });
  });

  it('đếm bài hoàn thành và bỏ unitId/orderInUnit khỏi đầu ra', () => {
    const u = buildCoursePath('c', [U('u1', 0)], [L('a', 'u1', 0, 0, 'COMPLETED'), L('b', 'u1', 1)])
      .units[0]!;
    expect(u).toMatchObject({ completedCount: 1, lessonCount: 2 });
    expect(u.lessons[0]).not.toHaveProperty('unitId');
    expect(u.lessons[0]).not.toHaveProperty('orderInUnit');
  });

  it('chương chưa có bài (PENDING) vẫn hiện', () => {
    const p = buildCoursePath(
      'c',
      [U('u1', 0), { ...U('u2', 1), status: 'PENDING' }],
      [L('a', 'u1', 0)],
    );
    expect(p.units[1]).toMatchObject({ status: 'PENDING', lessons: [], lessonCount: 0 });
  });

  it('strength theo bài (null = chưa luyện); chương thành thạo khi mọi bài ≥ 0,8', () => {
    const p = buildCoursePath(
      'c',
      [U('u1', 0), U('u2', 1)],
      [L('a', 'u1', 0), L('b', 'u1', 1), L('c', 'u2', 0)],
      new Map([
        ['a', 0.9],
        ['b', 0.85],
        ['c', 0.4],
      ]),
    );
    expect(p.units[0]!.lessons.map((l) => l.strength)).toEqual([0.9, 0.85]);
    expect(p.units[0]!.mastered).toBe(true);
    expect(p.units[1]!.mastered).toBe(false);
    const fresh = buildCoursePath('c', [U('u1', 0)], [L('a', 'u1', 0)]);
    expect(fresh.units[0]!.lessons[0]!.strength).toBeNull();
    expect(fresh.units[0]!.mastered).toBe(false);
  });
});
