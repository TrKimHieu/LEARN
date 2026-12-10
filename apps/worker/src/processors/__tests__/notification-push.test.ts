import { describe, expect, it, vi } from 'vitest';
import { buildPushMessages, sendPush } from '../notification-push.processor';

const payload = { courseId: 'c1', courseTitle: 'Khoá A', actorName: 'Lan' };

describe('buildPushMessages', () => {
  it('nội dung và url theo từng loại thông báo', () => {
    const [shared, deleted, removed] = buildPushMessages([
      { token: 't1', type: 'COURSE_SHARED', payload },
      { token: 't2', type: 'COURSE_DELETED', payload },
      { token: 't3', type: 'COURSE_ACCESS_REMOVED', payload },
    ]);
    expect(shared).toMatchObject({
      to: 't1',
      title: 'Lan chia sẻ khoá học',
      body: 'Khoá A',
      data: { url: '/course/c1' },
    });
    expect(deleted).toMatchObject({
      title: 'Khoá học đã bị xoá',
      body: 'Lan đã xoá "Khoá A"',
      data: { url: '/notifications' },
    });
    expect(removed).toMatchObject({
      title: 'Bạn không còn truy cập khoá học',
      body: 'Khoá A',
      data: { url: '/notifications' },
    });
  });
});

describe('sendPush', () => {
  const msg = (i: number) => ({ to: `t${i}`, title: 'x', body: 'y', data: { url: '/' } });

  it('gửi theo lô 100, xoá token DeviceNotRegistered', async () => {
    const fetchFn = vi.fn(async (_url: string, init: { body: string }) => {
      const batch = JSON.parse(init.body) as Array<{ to: string }>;
      return new Response(
        JSON.stringify({
          data: batch.map((m) =>
            m.to === 't5'
              ? { status: 'error', details: { error: 'DeviceNotRegistered' } }
              : { status: 'ok', id: 'r' },
          ),
        }),
        { status: 200 },
      );
    });
    const removeTokens = vi.fn(async (_tokens: string[]) => undefined);
    await sendPush(
      Array.from({ length: 250 }, (_, i) => msg(i)),
      { fetchFn: fetchFn as never, removeTokens },
    );
    expect(fetchFn).toHaveBeenCalledTimes(3);
    expect(removeTokens).toHaveBeenCalledWith(['t5']);
  });

  it('lỗi HTTP 5xx thì ném để BullMQ thử lại', async () => {
    const fetchFn = vi.fn(async () => new Response('busy', { status: 503 }));
    await expect(
      sendPush([msg(1)], { fetchFn: fetchFn as never, removeTokens: vi.fn() }),
    ).rejects.toThrow();
  });
});
