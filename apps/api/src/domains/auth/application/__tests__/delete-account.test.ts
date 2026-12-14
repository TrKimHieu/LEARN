import { describe, it, expect, vi } from 'vitest';
import { hashPassword } from '@learn/db';
import { AuthService } from '../auth.service';

async function setup() {
  const user = { id: 'u1', displayName: 'Chủ', passwordHash: await hashPassword('pw-123456') };
  const tx = {
    course: {
      findMany: vi.fn(async () => [
        { id: 'c1', title: 'Khoá A', members: [{ userId: 'm1' }, { userId: 'u1' }] },
      ]),
      updateMany: vi.fn(async () => ({})),
    },
    courseShareLink: { updateMany: vi.fn(async () => ({})) },
    courseMember: { deleteMany: vi.fn(async () => ({})) },
    deck: { updateMany: vi.fn(async () => ({})) },
    pushToken: { deleteMany: vi.fn(async () => ({})) },
    notification: { deleteMany: vi.fn(async () => ({})) },
  };
  const users = { findById: vi.fn(async () => user), softDelete: vi.fn(async () => ({})) };
  const refreshTokens = { revokeAllForUser: vi.fn(async () => ({})) };
  const passwordResets = { invalidateAllForUser: vi.fn(async () => ({})) };
  const prisma = { client: { $transaction: async (fn: (t: unknown) => unknown) => fn(tx) } };
  const audit = { log: vi.fn(async () => ({})) };
  const notifications = {
    notify: vi.fn(async (_tx: unknown, ids: string[]) => ids.map((id) => `n-${id}`)),
    enqueuePush: vi.fn(async () => {}),
  };
  const none = {} as never;
  const service = new AuthService(
    users as never,
    refreshTokens as never,
    none,
    none,
    prisma as never,
    none,
    none,
    passwordResets as never,
    none,
    none,
    audit as never,
    notifications as never,
  );
  return { service, tx, users, refreshTokens, notifications };
}

describe('AuthService.deleteAccount', () => {
  it('gỡ khoá học, bộ thẻ, link, thành viên và thiết bị của tài khoản trong cùng transaction', async () => {
    const { service, tx, users, refreshTokens, notifications } = await setup();
    await service.deleteAccount('u1', 'pw-123456');

    const ownedIn = { in: ['c1'] };
    expect(tx.course.updateMany).toHaveBeenCalledWith({
      where: { id: ownedIn },
      data: { deletedAt: expect.any(Date) },
    });
    expect(tx.courseShareLink.updateMany).toHaveBeenCalledWith({
      where: { courseId: ownedIn, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(tx.courseMember.deleteMany).toHaveBeenCalledWith({
      where: { OR: [{ courseId: ownedIn }, { userId: 'u1' }] },
    });
    expect(tx.deck.updateMany).toHaveBeenCalledWith({
      where: { userId: 'u1', deletedAt: null },
      data: { deletedAt: expect.any(Date) },
    });
    expect(tx.pushToken.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
    expect(users.softDelete).toHaveBeenCalledWith('u1', tx);
    expect(refreshTokens.revokeAllForUser).toHaveBeenCalledWith('u1', tx);

    // Thành viên khác được báo; chính chủ không tự nhận thông báo.
    expect(notifications.notify).toHaveBeenCalledWith(tx, ['m1'], 'COURSE_DELETED', {
      courseId: 'c1',
      courseTitle: 'Khoá A',
      actorName: 'Chủ',
    });
    expect(notifications.enqueuePush).toHaveBeenCalledWith(['n-m1']);
  });

  it('sai mật khẩu thì không động vào dữ liệu', async () => {
    const { service, tx, users } = await setup();
    await expect(service.deleteAccount('u1', 'sai')).rejects.toThrow();
    expect(tx.course.findMany).not.toHaveBeenCalled();
    expect(users.softDelete).not.toHaveBeenCalled();
  });
});
