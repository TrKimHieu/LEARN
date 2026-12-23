import { describe, expect, it, vi } from 'vitest';
import { PrefsService } from '../prefs.service';

const C = '11111111-1111-4111-8111-111111111111';

function setup(row: unknown, readable: boolean) {
  const prisma = {
    userPrefs: {
      findUnique: vi.fn(async (_a?: unknown) => row),
      upsert: vi.fn(async (a: { create: object }) => ({
        dailyGoalMinutes: 10,
        reminderHour: 19,
        activeCourseId: null,
        ...a.create,
      })),
    },
    course: { findFirst: vi.fn(async (_a?: unknown) => (readable ? { id: C } : null)) },
  };
  return { svc: new PrefsService({ client: prisma } as never), prisma };
}

describe('PrefsService', () => {
  it('chưa có: mặc định 10 phút, chưa chọn khoá', async () => {
    expect(await setup(null, true).svc.get('u')).toEqual({
      dailyGoalMinutes: 10,
      reminderHour: 19,
      activeCourseId: null,
    });
  });
  it('khoá đang học mất quyền đọc: trả null', async () => {
    const { svc, prisma } = setup(
      { dailyGoalMinutes: 15, reminderHour: 21, activeCourseId: C },
      false,
    );
    expect(await svc.get('u')).toEqual({
      dailyGoalMinutes: 15,
      reminderHour: 21,
      activeCourseId: null,
    });
    expect(JSON.stringify(prisma.course.findFirst.mock.calls[0]![0])).toContain('"ownerId":"u"');
  });
  it('đặt khoá không đọc được: 404, không ghi', async () => {
    const { svc, prisma } = setup(null, false);
    await expect(svc.update('u', { activeCourseId: C })).rejects.toMatchObject({ status: 404 });
    expect(prisma.userPrefs.upsert).not.toHaveBeenCalled();
  });
  it('đặt mục tiêu và khoá đọc được; null để bỏ chọn', async () => {
    const { svc } = setup(null, true);
    expect(await svc.update('u', { dailyGoalMinutes: 20, activeCourseId: C })).toEqual({
      dailyGoalMinutes: 20,
      reminderHour: 19,
      activeCourseId: C,
    });
    expect(await svc.update('u', { activeCourseId: null })).toMatchObject({ activeCourseId: null });
  });
});
