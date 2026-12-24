import { describe, it, expect, vi } from 'vitest';
import { ModerationService } from '../moderation.service';

function setup() {
  const tx = {
    userBlock: { createMany: vi.fn(async () => ({})) },
    friendship: { deleteMany: vi.fn(async () => ({})) },
    courseMember: { deleteMany: vi.fn(async () => ({})) },
    course: {
      findFirst: vi.fn(async () => ({ title: 'Khoá X', members: [{ userId: 'm1' }] })),
      update: vi.fn(async () => ({})),
    },
    courseShareLink: { updateMany: vi.fn(async () => ({})) },
    contentReport: { updateMany: vi.fn(async () => ({})) },
    user: { update: vi.fn(async () => ({})) },
    refreshToken: { updateMany: vi.fn(async () => ({})) },
    pushToken: { deleteMany: vi.fn(async () => ({})) },
  };
  const db = {
    lesson: {
      findFirst: vi.fn(async (): Promise<unknown> => ({ title: 'Bài 1', contentMd: 'Nội dung' })),
    },
    course: { findFirst: vi.fn(async () => ({ ownerId: 'owner' })) },
    user: { findFirst: vi.fn(async () => ({ id: 'u2' })) },
    contentReport: {
      findFirst: vi.fn(async (): Promise<unknown> => null),
      create: vi.fn(async () => ({})),
      update: vi.fn(async () => ({})),
    },
    $transaction: async (fn: (t: unknown) => unknown) => fn(tx),
  };
  const notifications = {
    notify: vi.fn(async (_t: unknown, ids: string[]) => ids.map((i) => `n-${i}`)),
    enqueuePush: vi.fn(async () => {}),
  };
  const audit = { log: vi.fn(async () => {}) };
  const service = new ModerationService(
    { client: db } as never,
    notifications as never,
    audit as never,
  );
  return { service, db, tx, notifications, audit };
}

const C = '11111111-1111-4111-8111-111111111111';

describe('ModerationService', () => {
  it('báo cáo bài AI lưu kèm đoạn nội dung; không đọc được bài thì 404', async () => {
    const { service, db } = setup();
    await service.report('u1', { targetType: 'LESSON', targetId: C, reason: 'INAPPROPRIATE' });
    expect(db.contentReport.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ targetType: 'LESSON', detail: 'Bài 1\nNội dung' }),
    });
    db.lesson.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.report('u1', { targetType: 'LESSON', targetId: C, reason: 'SPAM' }),
    ).rejects.toThrow();
  });

  it('báo lỗi hai câu hỏi khác nhau của một bài: chỉ coi là lặp khi cùng nội dung', async () => {
    const { service, db } = setup();
    const detail = 'Câu hỏi: “HTML là gì?”\nĐáp án sai';
    await service.report('u1', { targetType: 'LESSON', targetId: C, reason: 'OTHER', detail });
    expect(db.contentReport.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ targetId: C, detail: { startsWith: detail } }),
      }),
    );
    await service.report('u1', { targetType: 'COURSE', targetId: C, reason: 'OTHER', detail });
    const where = (db.contentReport.findFirst.mock.calls.at(-1) as unknown[])[0];
    expect(where).not.toHaveProperty('where.detail');
  });

  it('báo cáo khoá học tạo một dòng; báo lại khi chưa xử lý thì không tạo thêm', async () => {
    const { service, db } = setup();
    await service.report('u1', { targetType: 'COURSE', targetId: C, reason: 'SPAM' });
    expect(db.contentReport.create).toHaveBeenCalledTimes(1);
    db.contentReport.findFirst.mockResolvedValueOnce({ id: 'r1' });
    await service.report('u1', { targetType: 'COURSE', targetId: C, reason: 'SPAM' });
    expect(db.contentReport.create).toHaveBeenCalledTimes(1);
  });

  it('không cho báo cáo khoá của chính mình hoặc chính mình', async () => {
    const { service } = setup();
    await expect(
      service.report('owner', { targetType: 'COURSE', targetId: C, reason: 'SPAM' }),
    ).rejects.toThrow();
    await expect(
      service.report('u1', { targetType: 'USER', targetId: 'u1', reason: 'SPAM' }),
    ).rejects.toThrow();
  });

  it('chặn: ghi dòng chặn, huỷ kết bạn hai chiều và gỡ quyền vào khoá của nhau', async () => {
    const { service, tx } = setup();
    await service.block('u1', 'u2');
    expect(tx.userBlock.createMany).toHaveBeenCalled();
    expect(tx.friendship.deleteMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { requesterId: 'u1', addresseeId: 'u2' },
          { requesterId: 'u2', addresseeId: 'u1' },
        ],
      },
    });
    expect(tx.courseMember.deleteMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { userId: 'u2', course: { ownerId: 'u1' } },
          { userId: 'u1', course: { ownerId: 'u2' } },
        ],
      },
    });
  });

  it('gỡ khoá học bị báo cáo: xoá mềm, báo thành viên, đóng mọi báo cáo cùng đối tượng', async () => {
    const { service, db, tx, notifications, audit } = setup();
    db.contentReport.findFirst.mockResolvedValueOnce({
      id: 'r1',
      targetType: 'COURSE',
      targetId: C,
    });
    await service.resolve('admin', 'r1', { action: 'REMOVE' });
    expect(tx.course.update).toHaveBeenCalledWith({
      where: { id: C },
      data: { deletedAt: expect.any(Date) },
    });
    expect(notifications.enqueuePush).toHaveBeenCalledWith(['n-m1']);
    expect(tx.contentReport.updateMany).toHaveBeenCalledWith({
      where: { targetType: 'COURSE', targetId: C, status: 'OPEN' },
      data: expect.objectContaining({ status: 'REMOVED', resolvedById: 'admin' }),
    });
    expect(audit.log).toHaveBeenCalled();
  });

  it('khoá người dùng bị báo cáo: đặt suspendedAt và thu hồi phiên', async () => {
    const { service, db, tx } = setup();
    db.contentReport.findFirst.mockResolvedValueOnce({
      id: 'r2',
      targetType: 'USER',
      targetId: 'u2',
    });
    await service.resolve('admin', 'r2', { action: 'REMOVE' });
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: 'u2' },
      data: { suspendedAt: expect.any(Date) },
    });
    expect(tx.refreshToken.updateMany).toHaveBeenCalled();
  });

  it('bỏ qua báo cáo chỉ đổi trạng thái', async () => {
    const { service, db, tx } = setup();
    db.contentReport.findFirst.mockResolvedValueOnce({
      id: 'r3',
      targetType: 'USER',
      targetId: 'u2',
    });
    await service.resolve('admin', 'r3', { action: 'DISMISS' });
    expect(db.contentReport.update).toHaveBeenCalledWith({
      where: { id: 'r3' },
      data: expect.objectContaining({ status: 'DISMISSED' }),
    });
    expect(tx.user.update).not.toHaveBeenCalled();
  });
});
