import { beforeAll, describe, expect, it } from 'vitest';
import {
  addCard,
  assertLocal,
  courseWithLessons,
  createDeck,
  http,
  registerUser,
  uuid,
  waitJob,
  ZERO_UUID,
  type TestUser,
  type Json,
} from './helpers';

beforeAll(assertLocal);

describe('Bộ thẻ và thẻ', () => {
  let user: TestUser;
  beforeAll(async () => {
    user = await registerUser('deck');
  });

  it('TC-DECK-01 tạo bộ thẻ trả 201 với bộ đếm bằng 0', async () => {
    const r = await http('POST', '/decks', { token: user.token, body: { title: 'Từ vựng' } });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({
      title: 'Từ vựng',
      cardCount: 0,
      newCount: 0,
      learningCount: 0,
      dueCount: 0,
      courseId: null,
    });
  });
  it('TC-DECK-02 tên bộ thẻ rỗng trả 400 với thông báo tiếng Việt', async () => {
    const r = await http('POST', '/decks', { token: user.token, body: { title: '   ' } });
    expect(r.status).toBe(400);
    expect(JSON.stringify(r.body.meta.fields)).toContain('Vui lòng nhập tên bộ thẻ');
  });
  it('TC-DECK-03 tên bộ thẻ dài hơn 100 ký tự trả 400', async () => {
    expect(
      (await http('POST', '/decks', { token: user.token, body: { title: 'x'.repeat(101) } }))
        .status,
    ).toBe(400);
  });
  it('TC-DECK-04 danh sách bộ thẻ chứa bộ vừa tạo', async () => {
    const d = await createDeck(user.token, 'Danh sách');
    const r = await http('GET', '/decks', { token: user.token });
    expect(r.body.decks.some((x: Json) => x.id === d.id)).toBe(true);
  });
  it('TC-DECK-05 đổi tên bộ thẻ', async () => {
    const d = await createDeck(user.token, 'Tên cũ');
    const r = await http('PATCH', `/decks/${d.id}`, {
      token: user.token,
      body: { title: 'Tên mới' },
    });
    expect(r.status).toBe(200);
    const list = await http('GET', '/decks', { token: user.token });
    expect(list.body.decks.find((x: Json) => x.id === d.id).title).toBe('Tên mới');
  });
  it('TC-DECK-06 xóa bộ thẻ thì thẻ bên trong cũng không còn', async () => {
    const d = await createDeck(user.token, 'Sẽ xóa');
    const c = await addCard(user.token, d.id);
    expect((await http('DELETE', `/decks/${d.id}`, { token: user.token })).status).toBeLessThan(
      300,
    );
    expect((await http('GET', `/decks/${d.id}/cards`, { token: user.token })).status).toBe(404);
    expect(
      (await http('PATCH', `/cards/${c.id}`, { token: user.token, body: { front: 'x' } })).status,
    ).toBe(404);
  });
  it('TC-CARD-01 thêm thẻ vào bộ trả 201, thẻ chưa ôn lần nào', async () => {
    const d = await createDeck(user.token);
    const r = await http('POST', `/decks/${d.id}/cards`, {
      token: user.token,
      body: { front: 'HTTP là gì?', back: 'Giao thức tầng ứng dụng' },
    });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({
      front: 'HTTP là gì?',
      back: 'Giao thức tầng ứng dụng',
      repetitions: 0,
      intervalDays: 0,
      lastReviewedAt: null,
    });
  });
  it('TC-CARD-02 mặt trước hoặc mặt sau rỗng trả 400', async () => {
    const d = await createDeck(user.token);
    expect(
      (
        await http('POST', `/decks/${d.id}/cards`, {
          token: user.token,
          body: { front: '', back: 'a' },
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await http('POST', `/decks/${d.id}/cards`, {
          token: user.token,
          body: { front: 'a', back: '' },
        })
      ).status,
    ).toBe(400);
  });
  it('TC-CARD-03 thêm thẻ vào bộ thì thẻ mới đến hạn ngay (dueAt <= bây giờ)', async () => {
    const d = await createDeck(user.token);
    const c = await http('POST', `/decks/${d.id}/cards`, {
      token: user.token,
      body: { front: 'Q', back: 'A' },
    });
    expect(new Date(c.body.dueAt).getTime()).toBeLessThanOrEqual(Date.now() + 1000);
    const detail = await http('GET', `/decks/${d.id}/cards`, { token: user.token });
    expect(detail.body.deck).toMatchObject({ cardCount: 1, newCount: 1, dueCount: 1 });
  });
  it('TC-CARD-04 mặt trước dài hơn 500 ký tự trả 400', async () => {
    const d = await createDeck(user.token);
    expect(
      (
        await http('POST', `/decks/${d.id}/cards`, {
          token: user.token,
          body: { front: 'x'.repeat(501), back: 'a' },
        })
      ).status,
    ).toBe(400);
  });
  it('TC-CARD-05 sửa nội dung thẻ', async () => {
    const d = await createDeck(user.token);
    const c = await addCard(user.token, d.id);
    const r = await http('PATCH', `/cards/${c.id}`, {
      token: user.token,
      body: { front: 'Mặt trước mới', back: 'Mặt sau mới' },
    });
    expect(r.status).toBe(200);
    const list = await http('GET', `/decks/${d.id}/cards`, { token: user.token });
    expect(list.body.cards[0]).toMatchObject({ front: 'Mặt trước mới', back: 'Mặt sau mới' });
  });
  it('TC-CARD-06 chuyển thẻ sang bộ khác', async () => {
    const a = await createDeck(user.token, 'Bộ A');
    const b = await createDeck(user.token, 'Bộ B');
    const c = await addCard(user.token, a.id);
    expect(
      (await http('PATCH', `/cards/${c.id}`, { token: user.token, body: { deckId: b.id } })).status,
    ).toBe(200);
    expect(
      (await http('GET', `/decks/${b.id}/cards`, { token: user.token })).body.cards,
    ).toHaveLength(1);
    expect(
      (await http('GET', `/decks/${a.id}/cards`, { token: user.token })).body.cards,
    ).toHaveLength(0);
  });
  it('TC-CARD-07 xóa thẻ làm giảm số thẻ của bộ', async () => {
    const d = await createDeck(user.token);
    const c = await addCard(user.token, d.id);
    expect((await http('DELETE', `/cards/${c.id}`, { token: user.token })).status).toBeLessThan(
      300,
    );
    expect(
      (await http('GET', `/decks/${d.id}/cards`, { token: user.token })).body.deck.cardCount,
    ).toBe(0);
  });
  it('TC-CARD-08 thẻ không tồn tại trả 404', async () => {
    expect(
      (await http('PATCH', `/cards/${ZERO_UUID}`, { token: user.token, body: { front: 'x' } }))
        .status,
    ).toBe(404);
    expect((await http('DELETE', `/cards/${ZERO_UUID}`, { token: user.token })).status).toBe(404);
  });
  it('TC-CARD-09 trường lạ trong thân tạo thẻ bị từ chối', async () => {
    const d = await createDeck(user.token);
    expect(
      (
        await http('POST', `/decks/${d.id}/cards`, {
          token: user.token,
          body: { front: 'a', back: 'b', dueAt: '2000-01-01T00:00:00Z' },
        })
      ).status,
    ).toBe(400);
  });
  it('TC-CARD-10 /flashcards/due liệt kê thẻ đến hạn kèm hệ số ease mặc định 2.5', async () => {
    const u = await registerUser('due');
    const d = await createDeck(u.token);
    await addCard(u.token, d.id);
    const r = await http('GET', '/flashcards/due', { token: u.token });
    expect(r.body.dueCount).toBe(1);
    expect(r.body.cards[0]).toMatchObject({ easeFactor: 2.5, lapses: 0, repetitions: 0 });
  });
  it('TC-CARD-11 /decks/:id/due chỉ gồm thẻ của bộ đó', async () => {
    const u = await registerUser('due2');
    const a = await createDeck(u.token, 'A');
    const b = await createDeck(u.token, 'B');
    await addCard(u.token, a.id, 'qa', 'aa');
    await addCard(u.token, b.id, 'qb', 'ab');
    const r = await http('GET', `/decks/${a.id}/due`, { token: u.token });
    expect(r.status).toBe(200);
    expect(r.body.cards.every((c: Json) => c.front === 'qa')).toBe(true);
  });
});

describe('Thẻ nháp do AI sinh', () => {
  let user: TestUser;
  let courseId: string;
  let drafts: Array<{ id: string }>;
  beforeAll(async () => {
    user = await registerUser('draft');
    const c = await courseWithLessons(user.token);
    courseId = c.course.id;
    const job = await http('POST', `/ai/courses/${courseId}/generate-flashcards`, {
      token: user.token,
      body: { lessonId: c.lessons[0].id, count: 6 },
    });
    await waitJob(user.token, job.body.id);
    drafts = (await http('GET', `/flashcards/drafts?aiJobId=${job.body.id}`, { token: user.token }))
      .body.drafts;
  });

  it('TC-DRAFT-01 job sinh thẻ nháp tạo ra ít nhất một thẻ nháp thuộc khóa học', async () => {
    expect(drafts.length).toBeGreaterThan(0);
    expect(drafts.length).toBeLessThanOrEqual(6);
  });
  it('TC-DRAFT-02 sửa nội dung thẻ nháp', async () => {
    const r = await http('PATCH', `/flashcards/drafts/${drafts[0].id}`, {
      token: user.token,
      body: { front: 'Nháp đã sửa' },
    });
    expect(r.status).toBe(200);
  });
  it('TC-DRAFT-03 chấp nhận nháp vào bộ mới tạo bộ thẻ và các thẻ', async () => {
    const ids = drafts.slice(0, 2).map((d) => d.id);
    const r = await http('POST', '/flashcards/drafts/accept', {
      token: user.token,
      body: { draftIds: ids, newDeckTitle: 'Từ AI' },
    });
    expect(r.status).toBeLessThan(300);
    expect(r.body.accepted).toBe(2);
    expect(
      (await http('GET', `/decks/${r.body.deckId}/cards`, { token: user.token })).body.cards,
    ).toHaveLength(2);
  });
  it('TC-DRAFT-04 phải chọn bộ có sẵn hoặc đặt tên bộ mới, không được cả hai', async () => {
    const d = await createDeck(user.token);
    const r = await http('POST', '/flashcards/drafts/accept', {
      token: user.token,
      body: { draftIds: [uuid()], deckId: d.id, newDeckTitle: 'Cả hai' },
    });
    expect(r.status).toBe(400);
  });
  it('TC-DRAFT-05 xóa thẻ nháp rồi không còn trong danh sách', async () => {
    const id = drafts[drafts.length - 1].id;
    expect(
      (await http('DELETE', `/flashcards/drafts/${id}`, { token: user.token })).status,
    ).toBeLessThan(300);
    const list = await http('GET', '/flashcards/drafts', { token: user.token });
    expect(list.body.drafts.some((x: Json) => x.id === id)).toBe(false);
  });
});
