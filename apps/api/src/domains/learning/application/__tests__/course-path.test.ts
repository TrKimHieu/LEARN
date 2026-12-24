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

describe('buildCoursePath — tiến trình sinh chương', () => {
  const now = new Date('2026-12-21T10:00:00Z');
  const old = new Date('2026-12-21T09:00:00Z');
  const unitOf = (row: Partial<PathUnitRow>) =>
    buildCoursePath('c', [{ ...U('u', 0), updatedAt: now, ...row }], [], new Map(), {
      now,
      staleMs: 10 * 60_000,
    }).units[0]!;
  const job = (status: string, extra: object = {}) => ({
    status,
    progress: 40,
    error: null,
    queuedAt: now,
    ...extra,
  });

  it('chương còn PENDING nhưng job đã xếp hàng thì báo đang tạo', () => {
    const u = unitOf({ status: 'PENDING', job: job('QUEUED') });
    expect(u.status).toBe('GENERATING');
    expect(u.generation).toMatchObject({ queued: true, stuck: false });
  });
  it('đang chạy thì kèm phần trăm', () => {
    expect(unitOf({ status: 'GENERATING', job: job('RUNNING') }).generation?.progress).toBe(40);
  });
  it('GENERATING quá hạn và không còn job sống thì kẹt', () => {
    const u = unitOf({ status: 'GENERATING', updatedAt: old, job: job('FAILED') });
    expect(u.generation?.stuck).toBe(true);
  });
  it('lỗi có lý do đọc được; lỗi thô của AI thì không đưa ra', () => {
    const err = (code: string) => job('FAILED', { error: { code, message: 'Hết giờ.' } });
    expect(unitOf({ status: 'FAILED', job: err('JOB_TIMEOUT') }).generation?.error).toBe(
      'Hết giờ.',
    );
    expect(
      unitOf({ status: 'FAILED', job: err('AI_GENERATION_FAILED') }).generation?.error,
    ).toBeNull();
  });
  it('xong một phần thì đếm phần thiếu', () => {
    const error = { code: 'PARTIAL_FAILURES', message: 'x', detail: { partialFailures: [{}, {}] } };
    expect(unitOf({ status: 'READY', job: job('SUCCEEDED', { error }) }).generation?.missing).toBe(
      2,
    );
    expect(unitOf({ status: 'READY', job: job('SUCCEEDED') }).generation).toBeNull();
  });
});

describe('chương READY còn bài tạo hỏng', () => {
  const now = new Date('2026-12-24T10:00:00Z');
  const clock = { now, staleMs: 60_000 };
  const partial = {
    code: 'PARTIAL_FAILURES',
    detail: { partialFailures: [{ node: 'Grid', errors: [] }] },
  };
  const generation = (job: object) =>
    buildCoursePath(
      'c1',
      [
        {
          id: 'u1',
          title: 'CSS',
          orderIndex: 0,
          status: 'READY',
          guidebookMd: null,
          job: { progress: 0, error: null, queuedAt: now, ...job } as never,
        },
      ],
      [],
      new Map(),
      clock,
    ).units[0]!.generation;

  it('báo số bài còn thiếu', () =>
    expect(generation({ status: 'SUCCEEDED', error: partial })).toMatchObject({ missing: 1 }));
  it('đang tạo lại: có tiến độ, vẫn biết còn thiếu mấy bài', () =>
    expect(
      generation({ status: 'RUNNING', progress: 40, inputParams: { retryNodes: ['Grid'] } }),
    ).toMatchObject({ missing: 1, progress: 40, retrying: true }));
  it('tạo lại hỏng: vẫn còn thiếu, bấm lại được', () =>
    expect(
      generation({ status: 'FAILED', error: { code: 'X' }, inputParams: { retryNodes: ['Grid'] } }),
    ).toMatchObject({ missing: 1, retrying: false }));
  it('tạo lại xong hết: không báo nữa', () =>
    expect(generation({ status: 'SUCCEEDED', inputParams: { retryNodes: ['Grid'] } })).toBeNull());
});
