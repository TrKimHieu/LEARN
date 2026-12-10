import { describe, expect, it, vi } from 'vitest';
import { NotificationsService } from '../notifications.service';

function setup() {
  const tx = {
    notification: { create: vi.fn(async ({ data }: { data: { id: string } }) => data) },
  };
  const client = {
    notification: {
      updateMany: vi.fn(async (_args: unknown) => ({ count: 1 })),
      findMany: vi.fn(async () => []),
      count: vi.fn(async () => 0),
    },
  };
  const queue = { notificationPush: { add: vi.fn(async () => ({})) } };
  const svc = new NotificationsService({ client } as never, queue as never);
  return { svc, tx, client, queue };
}

const payload = { courseId: 'c1', courseTitle: 'Khoá', actorName: 'Chủ' };

describe('NotificationsService', () => {
  it('notify tạo một thông báo cho mỗi người, trả id', async () => {
    const { svc, tx } = setup();
    const ids = await svc.notify(tx as never, ['u1', 'u2'], 'COURSE_SHARED', payload);
    expect(ids).toHaveLength(2);
    expect(tx.notification.create).toHaveBeenCalledTimes(2);
    expect(tx.notification.create.mock.calls[1]![0]).toMatchObject({
      data: { userId: 'u2', type: 'COURSE_SHARED', payload },
    });
  });

  it('enqueuePush rỗng thì không đẩy job', async () => {
    const { svc, queue } = setup();
    await svc.enqueuePush([]);
    expect(queue.notificationPush.add).not.toHaveBeenCalled();
    await svc.enqueuePush(['n1']);
    expect(queue.notificationPush.add).toHaveBeenCalledWith(
      'push',
      { notificationIds: ['n1'] },
      expect.objectContaining({ attempts: 5 }),
    );
  });

  it('đánh dấu đã đọc chỉ trong thông báo của chính user', async () => {
    const { svc, client } = setup();
    await svc.markRead('u1', { ids: ['a0000000-0000-4000-8000-000000000000'] });
    expect(client.notification.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ userId: 'u1' }) }),
    );
    await svc.markRead('u1', { all: true });
    expect(client.notification.updateMany.mock.calls[1]![0]).toMatchObject({
      where: { userId: 'u1', readAt: null },
    });
  });
});
