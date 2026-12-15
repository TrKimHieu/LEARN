import { beforeAll, describe, expect, it } from 'vitest';
import {
  addCard,
  assertLocal,
  createDeck,
  http,
  registerUser,
  ZERO_UUID,
  type TestUser,
  type Json,
} from './helpers';

beforeAll(assertLocal);

const now = () => new Date().toISOString();
const review = (
  token: string,
  cardId: string,
  grade: string,
  extra: { reviewedAt?: string; key?: string } = {},
) =>
  http('POST', `/cards/${cardId}/review`, {
    token,
    body: { grade, reviewedAt: extra.reviewedAt ?? now() },
    headers: extra.key ? { 'Idempotency-Key': extra.key } : {},
  });

describe('Ôn thẻ theo lịch SM-2', () => {
  let user: TestUser;
  let deckId: string;
  beforeAll(async () => {
    user = await registerUser('srs');
    deckId = (await createDeck(user.token)).id;
  });

  it('TC-SRS-01 chấm GOOD lần đầu: lặp 1 lần, giãn cách 1 ngày, ease giữ 2.5', async () => {
    const c = await addCard(user.token, deckId);
    const r = await review(user.token, c.id, 'GOOD');
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({
      cardId: c.id,
      repetitions: 1,
      intervalDays: 1,
      easeFactor: 2.5,
      applied: true,
    });
  });
  it('TC-SRS-02 chấm GOOD lần hai: giãn cách 6 ngày', async () => {
    const c = await addCard(user.token, deckId);
    await review(user.token, c.id, 'GOOD');
    const r = await review(user.token, c.id, 'GOOD', {
      reviewedAt: new Date(Date.now() + 1000).toISOString(),
    });
    expect(r.body).toMatchObject({ repetitions: 2, intervalDays: 6 });
  });
  it('TC-SRS-03 chấm AGAIN (chưa thuộc): về 0 lần lặp, giãn cách 1 ngày, ease giảm', async () => {
    const c = await addCard(user.token, deckId);
    const r = await review(user.token, c.id, 'AGAIN');
    expect(r.body).toMatchObject({ repetitions: 0, intervalDays: 1 });
    expect(r.body.easeFactor).toBeLessThan(2.5);
  });
  it('TC-SRS-04 máy chủ vẫn hỗ trợ HARD (ease giảm) và EASY (ease tăng) dù giao diện chỉ dùng hai mức', async () => {
    const h = await review(user.token, (await addCard(user.token, deckId)).id, 'HARD');
    const e = await review(user.token, (await addCard(user.token, deckId)).id, 'EASY');
    expect(h.body.easeFactor).toBeLessThan(2.5);
    expect(e.body.easeFactor).toBeGreaterThan(2.5);
  });
  it('TC-SRS-05 ôn lại cùng Idempotency-Key và cùng nội dung trả kết quả cũ, không áp dụng hai lần', async () => {
    const c = await addCard(user.token, deckId);
    const reviewedAt = now();
    const a = await review(user.token, c.id, 'GOOD', { reviewedAt, key: 'srs-key-0001' });
    const b = await review(user.token, c.id, 'GOOD', { reviewedAt, key: 'srs-key-0001' });
    expect(b.status).toBeLessThan(300);
    expect(b.body.repetitions).toBe(a.body.repetitions);
    expect(b.body.dueAt).toBe(a.body.dueAt);
    const list = await http('GET', `/decks/${deckId}/cards`, { token: user.token });
    expect(list.body.cards.find((x: Json) => x.id === c.id).repetitions).toBe(1);
  });
  it('TC-SRS-06 dùng lại Idempotency-Key cho lượt chấm khác bị từ chối 409', async () => {
    const c = await addCard(user.token, deckId);
    await review(user.token, c.id, 'GOOD', { key: 'srs-key-0002' });
    const r = await review(user.token, c.id, 'AGAIN', {
      reviewedAt: new Date(Date.now() + 2000).toISOString(),
      key: 'srs-key-0002',
    });
    expect(r.status).toBe(409);
    expect(r.body.meta.reason).toBe('IDEMPOTENCY_KEY_REUSED');
  });
  it('TC-SRS-07 Idempotency-Key là tùy chọn khi ôn (thiếu khóa vẫn xử lý được)', async () => {
    const c = await addCard(user.token, deckId);
    expect((await review(user.token, c.id, 'GOOD')).status).toBe(201);
  });
  it('TC-SRS-08 mức chấm không hợp lệ trả 400', async () => {
    const c = await addCard(user.token, deckId);
    const r = await review(user.token, c.id, 'MEH');
    expect(r.status).toBe(400);
    expect(r.body.meta.fields).toHaveProperty('grade');
  });
  it('TC-SRS-09 thiếu reviewedAt trả 400', async () => {
    const c = await addCard(user.token, deckId);
    const r = await http('POST', `/cards/${c.id}/review`, {
      token: user.token,
      body: { grade: 'GOOD' },
    });
    expect(r.status).toBe(400);
  });
  it('TC-SRS-10 lượt chấm cũ hơn lượt đã áp dụng chỉ lưu lịch sử (applied=false), không đổi lịch', async () => {
    const c = await addCard(user.token, deckId);
    const first = await review(user.token, c.id, 'GOOD');
    const old = await review(user.token, c.id, 'AGAIN', { reviewedAt: '2020-01-01T00:00:00.000Z' });
    expect(old.body.applied).toBe(false);
    expect(old.body.dueAt).toBe(first.body.dueAt);
  });
  it('TC-SRS-11 thẻ vừa ôn không còn trong danh sách đến hạn, nextDueAt được đặt', async () => {
    const u = await registerUser('srs2');
    const d = await createDeck(u.token);
    const c = await addCard(u.token, d.id);
    await review(u.token, c.id, 'GOOD');
    const due = await http('GET', '/flashcards/due', { token: u.token });
    expect(due.body.dueCount).toBe(0);
    expect(due.body.nextDueAt).not.toBeNull();
  });
  it('TC-SRS-12 hàng đợi ôn tập gộp thẻ đến hạn với kind=flashcard', async () => {
    const u = await registerUser('srs3');
    const d = await createDeck(u.token, 'Hàng đợi');
    await addCard(u.token, d.id, 'Hỏi', 'Đáp');
    const r = await http('GET', '/reviews/queue', { token: u.token });
    expect(r.status).toBe(200);
    expect(r.body.items[0]).toMatchObject({
      kind: 'flashcard',
      front: 'Hỏi',
      deckTitle: 'Hàng đợi',
    });
    expect(r.body.dueCount).toBe(1);
  });
  it('TC-SRS-13 chấm câu hỏi bài tập không tồn tại trả 404', async () => {
    const r = await http('POST', `/reviews/${ZERO_UUID}`, {
      token: user.token,
      body: { grade: 'GOOD', reviewedAt: now() },
    });
    expect(r.status).toBe(404);
  });
});
