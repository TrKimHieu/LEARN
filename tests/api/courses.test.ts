import { beforeAll, describe, expect, it } from 'vitest';
import {
  assertLocal,
  createCourse,
  http,
  registerUser,
  uuid,
  ZERO_UUID,
  type TestUser,
  type Json,
} from './helpers';

beforeAll(assertLocal);

describe('Khóa học', () => {
  let user: TestUser;
  beforeAll(async () => {
    user = await registerUser('course');
  });

  it('TC-COURSE-01 tạo khóa học trả 201, trạng thái DRAFT, ngôn ngữ mặc định vi', async () => {
    const r = await http('POST', '/courses', {
      token: user.token,
      body: { title: 'Cơ sở dữ liệu' },
    });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ title: 'Cơ sở dữ liệu', status: 'DRAFT', language: 'vi' });
    expect(r.body.stats).toMatchObject({ completedLessons: 0, totalLessons: 0 });
  });
  it('TC-COURSE-02 tiêu đề rỗng trả 400 với thông báo tiếng Việt', async () => {
    const r = await http('POST', '/courses', { token: user.token, body: { title: '' } });
    expect(r.status).toBe(400);
    expect(JSON.stringify(r.body.meta.fields)).toContain('Vui lòng nhập tên khóa học');
  });
  it('TC-COURSE-03 danh sách workspace chứa khóa học vừa tạo với số bài và tài liệu', async () => {
    const c = await createCourse(user.token, 'Hệ điều hành');
    const r = await http('GET', '/workspace', { token: user.token });
    expect(r.status).toBe(200);
    const found = r.body.courses.find((x: Json) => x.id === c.id);
    expect(found).toMatchObject({ title: 'Hệ điều hành', documentCount: 0, lessonCount: 0 });
  });
  it('TC-COURSE-04 xem chi tiết khóa học của mình', async () => {
    const c = await createCourse(user.token, 'Chi tiết');
    const r = await http('GET', `/courses/${c.id}`, { token: user.token });
    expect(r.status).toBe(200);
    expect(r.body.id).toBe(c.id);
  });
  it('TC-COURSE-05 khóa học không tồn tại trả 404', async () => {
    expect((await http('GET', `/courses/${ZERO_UUID}`, { token: user.token })).status).toBe(404);
  });
  it('TC-COURSE-06 id không phải UUID trả 400 hoặc 404, không phải 500', async () => {
    const r = await http('GET', '/courses/khong-phai-uuid', { token: user.token });
    expect([400, 404]).toContain(r.status);
  });
  it('TC-COURSE-07 cập nhật tiêu đề và mô tả', async () => {
    const user = await registerUser('c07');
    const c = await createCourse(user.token, 'Tên cũ');
    const r = await http('PATCH', `/courses/${c.id}`, {
      token: user.token,
      body: { title: 'Tên mới', description: 'Mô tả mới' },
    });
    expect(r.status).toBe(200);
    const g = await http('GET', `/courses/${c.id}`, { token: user.token });
    expect(g.body).toMatchObject({ title: 'Tên mới', description: 'Mô tả mới' });
  });
  it('TC-COURSE-08 chuyển trạng thái khóa học sang ARCHIVED', async () => {
    const user = await registerUser('c08');
    const c = await createCourse(user.token, 'Lưu trữ');
    const r = await http('PATCH', `/courses/${c.id}`, {
      token: user.token,
      body: { status: 'ARCHIVED' },
    });
    expect(r.status).toBe(200);
    expect((await http('GET', `/courses/${c.id}`, { token: user.token })).body.status).toBe(
      'ARCHIVED',
    );
  });
  it('TC-COURSE-09 trạng thái không hợp lệ trả 400', async () => {
    const user = await registerUser('c09');
    const c = await createCourse(user.token, 'Sai trạng thái');
    expect(
      (await http('PATCH', `/courses/${c.id}`, { token: user.token, body: { status: 'DELETED' } }))
        .status,
    ).toBe(400);
  });
  it('TC-COURSE-10 tiêu đề dài hơn 200 ký tự trả 400', async () => {
    const r = await http('POST', '/courses', {
      token: user.token,
      body: { title: 'x'.repeat(201) },
    });
    expect(r.status).toBe(400);
  });
  it('TC-COURSE-11 trường lạ trong thân yêu cầu bị từ chối', async () => {
    const r = await http('POST', '/courses', {
      token: user.token,
      body: { title: 'Hợp lệ', ownerId: uuid() },
    });
    expect(r.status).toBe(400);
  });
  it('TC-COURSE-12 xóa khóa học rồi truy cập lại trả 404', async () => {
    const user = await registerUser('c12');
    const c = await createCourse(user.token, 'Sẽ xóa');
    const d = await http('DELETE', `/courses/${c.id}`, { token: user.token });
    expect(d.status).toBeLessThan(300);
    expect((await http('GET', `/courses/${c.id}`, { token: user.token })).status).toBe(404);
  });
  it('TC-COURSE-13 xóa khóa học không còn xuất hiện trong workspace', async () => {
    const user = await registerUser('c13');
    const c = await createCourse(user.token, 'Biến mất');
    await http('DELETE', `/courses/${c.id}`, { token: user.token });
    const r = await http('GET', '/workspace', { token: user.token });
    expect(r.body.courses.some((x: Json) => x.id === c.id)).toBe(false);
  });
  it('TC-COURSE-14 thiếu token trả 401 ở mọi endpoint khóa học', async () => {
    for (const [m, p] of [
      ['GET', '/workspace'],
      ['POST', '/courses'],
      ['GET', `/courses/${ZERO_UUID}`],
    ] as const) {
      expect((await http(m, p)).status, `${m} ${p}`).toBe(401);
    }
  });
});

describe('Khóa học: hạn mức gói FREE', () => {
  it('TC-COURSE-15 gói FREE tối đa 3 khóa học, khóa thứ 4 bị từ chối', async () => {
    const u = await registerUser('quota');
    for (let i = 1; i <= 3; i++) await createCourse(u.token, `Khóa ${i}`);
    const r = await http('POST', '/courses', { token: u.token, body: { title: 'Khóa 4' } });
    expect(r.status).toBe(402);
    expect(r.body.code).toBe('QUOTA_EXCEEDED');
  });
  it('TC-COURSE-16 hạn mức đã dùng được phản ánh trong /usage', async () => {
    const u = await registerUser('usage');
    await createCourse(u.token, 'Một');
    await createCourse(u.token, 'Hai');
    const r = await http('GET', '/usage', { token: u.token });
    expect(r.body.COURSES_CREATED).toMatchObject({ used: 2, limit: 3 });
  });
  it('TC-COURSE-17 xóa khóa học hoàn lại hạn mức (hạn mức tính theo số khóa đang có)', async () => {
    const u = await registerUser('usage2');
    const c = await createCourse(u.token, 'Một');
    await http('DELETE', `/courses/${c.id}`, { token: u.token });
    const r = await http('GET', '/usage', { token: u.token });
    expect(r.body.COURSES_CREATED.used).toBe(0);
    expect(r.body.COURSES_CREATED.limit).toBe(3);
  });
  it('TC-COURSE-18 workspace của người dùng mới là danh sách rỗng', async () => {
    const u = await registerUser('empty');
    const r = await http('GET', '/workspace', { token: u.token });
    expect(r.body.courses).toEqual([]);
  });
});
