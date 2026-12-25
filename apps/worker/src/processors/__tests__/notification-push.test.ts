import { describe, expect, it, vi } from 'vitest';
import { buildPushMessages, checkReceipts, sendPush } from '../notification-push.processor';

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

  it('AI xong và nhắc ôn: mở đúng màn', () => {
    const job = { courseId: 'c1', deckId: null };
    const [course, cards, failed, due] = buildPushMessages([
      {
        token: 't',
        type: 'AI_JOB_FINISHED',
        payload: { ...job, kind: 'COURSE', status: 'SUCCEEDED' },
      },
      {
        token: 't',
        type: 'AI_JOB_FINISHED',
        payload: { ...job, kind: 'FLASHCARDS', status: 'SUCCEEDED' },
      },
      {
        token: 't',
        type: 'AI_JOB_FINISHED',
        payload: { ...job, kind: 'FLASHCARDS', status: 'FAILED' },
      },
      { token: 't', type: 'REVIEW_DUE', payload: { day: '2026-12-14', dueCount: 4 } },
    ]);
    expect(course).toMatchObject({ title: 'Khoá học đã sẵn sàng', data: { url: '/course/c1' } });
    expect(cards).toMatchObject({
      title: 'Thẻ ghi nhớ đã sẵn sàng',
      data: { url: '/flashcards-drafts' },
    });
    expect(failed).toMatchObject({
      title: 'Tạo thẻ không thành công',
      data: { url: '/notifications' },
    });
    expect(due).toMatchObject({
      title: 'Đến giờ ôn thẻ',
      body: '4 thẻ đang chờ bạn ôn hôm nay.',
      data: { url: '/deck-review' },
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
    const tickets = await sendPush(
      Array.from({ length: 250 }, (_, i) => msg(i)),
      { fetchFn: fetchFn as never, removeTokens },
    );
    expect(fetchFn).toHaveBeenCalledTimes(3);
    expect(removeTokens).toHaveBeenCalledWith(['t5']);
    // Chỉ push Expo đã nhận mới có ticket, gắn đúng token.
    expect(tickets).toHaveLength(249);
    expect(tickets.map((t) => t.token)).not.toContain('t5');
  });

  it('Expo từ chối vì thiếu cấu hình push: báo ra lý do, không im lặng', async () => {
    const fetchFn = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            data: [{ status: 'error', details: { error: 'InvalidCredentials' } }, { status: 'ok' }],
          }),
        ),
    );
    const warn = vi.fn();
    await sendPush([msg(1), msg(2)], { fetchFn: fetchFn as never, removeTokens: vi.fn(), warn });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('InvalidCredentials'));
  });

  it('lỗi HTTP 5xx thì ném để BullMQ thử lại', async () => {
    const fetchFn = vi.fn(async () => new Response('busy', { status: 503 }));
    await expect(
      sendPush([msg(1)], { fetchFn: fetchFn as never, removeTokens: vi.fn() }),
    ).rejects.toThrow();
  });
});

describe('checkReceipts', () => {
  const tickets = ['a', 'b', 'c'].map((id) => ({ id, token: `token-${id}` }));
  const reply = (data: object) => vi.fn(async () => new Response(JSON.stringify({ data })));

  it('hỏi đúng mã, xoá token máy đã gỡ app, báo lỗi khác, đếm push đã tới', async () => {
    const fetchFn = reply({
      a: { status: 'ok' },
      b: { status: 'error', details: { error: 'DeviceNotRegistered' } },
      c: { status: 'error', details: { error: 'InvalidCredentials' } },
    });
    const removeTokens = vi.fn(async (_tokens: string[]) => undefined);
    const warn = vi.fn();
    const ok = await checkReceipts(tickets, { fetchFn: fetchFn as never, removeTokens, warn });
    expect(ok).toBe(1);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, { body: string }];
    expect(url).toContain('/push/getReceipts');
    expect(JSON.parse(init.body)).toEqual({ ids: ['a', 'b', 'c'] });
    expect(removeTokens).toHaveBeenCalledWith(['token-b']);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('InvalidCredentials'));
  });

  it('chưa có receipt hoặc lỗi HTTP thì ném để hỏi lại', async () => {
    const deps = { removeTokens: vi.fn(), warn: vi.fn() };
    await expect(
      checkReceipts(tickets, { ...deps, fetchFn: reply({ a: { status: 'ok' } }) as never }),
    ).rejects.toThrow('2/3');
    await expect(
      checkReceipts(tickets, {
        ...deps,
        fetchFn: vi.fn(async () => new Response('busy', { status: 503 })) as never,
      }),
    ).rejects.toThrow('503');
  });
});
