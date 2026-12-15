import { beforeAll, describe, expect, it } from 'vitest';
import {
  addTextDoc,
  assertLocal,
  courseWithLessons,
  createCourse,
  http,
  registerUser,
  waitJob,
  ZERO_UUID,
  type TestUser,
  type Json,
} from './helpers';

beforeAll(assertLocal);

describe('AI: sinh bài học và thẻ nháp (LLM mock)', () => {
  let user: TestUser;
  let courseId: string;
  let jobId: string;
  let lessonId: string;

  beforeAll(async () => {
    user = await registerUser('ai');
    const c = await courseWithLessons(user.token);
    courseId = c.course.id;
    lessonId = c.lessons[0].id;
    const jobs = await http('GET', `/ai/jobs?courseId=${courseId}`, { token: user.token });
    jobId = jobs.body.jobs[0]?.id;
  });

  it('TC-AI-01 sinh bài học từ tài liệu tạo job QUEUED rồi chạy tới SUCCEEDED (LLM mock)', async () => {
    const u = await registerUser('ai1');
    const c = await createCourse(u.token);
    await addTextDoc(u.token, c.id);
    const r = await http('POST', `/ai/courses/${c.id}/generate-lessons`, {
      token: u.token,
      body: {},
    });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ type: 'GENERATE_LESSONS', status: 'QUEUED', courseId: c.id });
    const done = await waitJob(u.token, r.body.id);
    expect(done.status).toBe('SUCCEEDED');
    expect(done.progress).toBe(100);
  });
  it('TC-AI-02 khóa học chưa có tài liệu bị từ chối 409, không tạo job', async () => {
    const u = await registerUser('ai2');
    const c = await createCourse(u.token);
    const r = await http('POST', `/ai/courses/${c.id}/generate-lessons`, {
      token: u.token,
      body: {},
    });
    expect(r.status).toBe(409);
    expect((await http('GET', '/ai/jobs', { token: u.token })).body.jobs).toHaveLength(0);
  });
  it('TC-AI-03 sinh bài học cho khóa học không tồn tại trả 404', async () => {
    expect(
      (
        await http('POST', `/ai/courses/${ZERO_UUID}/generate-lessons`, {
          token: user.token,
          body: {},
        })
      ).status,
    ).toBe(404);
  });
  it('TC-AI-04 documentIds không thuộc khóa học bị từ chối 404', async () => {
    const r = await http('POST', `/ai/courses/${courseId}/generate-lessons`, {
      token: user.token,
      body: { documentIds: [ZERO_UUID] },
    });
    expect(r.status).toBe(404);
  });
  it('TC-AI-05 [hồi quy BUG-001] GET /ai/jobs trả đủ trường cho từng job, không phải đối tượng rỗng', async () => {
    const r = await http('GET', '/ai/jobs', { token: user.token });
    expect(r.status).toBe(200);
    expect(r.body.jobs.length).toBeGreaterThan(0);
    for (const j of r.body.jobs) {
      expect(j).toMatchObject({
        id: expect.any(String),
        courseId: expect.any(String),
        type: expect.any(String),
        status: expect.any(String),
      });
    }
  });
  it('TC-AI-06 lọc danh sách job theo courseId', async () => {
    const r = await http('GET', `/ai/jobs?courseId=${courseId}`, { token: user.token });
    expect(r.status).toBe(200);
    expect(r.body.jobs.every((j: Json) => j.courseId === courseId)).toBe(true);
  });
  it('TC-AI-07 courseId không phải UUID trả 400', async () => {
    expect((await http('GET', '/ai/jobs?courseId=abc', { token: user.token })).status).toBe(400);
  });
  it('TC-AI-08 chi tiết job có các bước đã chạy (runs) với token và độ trễ', async () => {
    const r = await http('GET', `/ai/jobs/${jobId}`, { token: user.token });
    expect(r.status).toBe(200);
    expect(r.body.runs.length).toBeGreaterThanOrEqual(2);
    expect(r.body.runs[0]).toMatchObject({ step: 'outline' });
    expect(r.body.runs[0].inputTokens).toBeGreaterThan(0);
  });
  it('TC-AI-09 job không tồn tại trả 404', async () => {
    expect((await http('GET', `/ai/jobs/${ZERO_UUID}`, { token: user.token })).status).toBe(404);
  });
  it('TC-AI-10 hủy job đã hoàn tất không đổi trạng thái SUCCEEDED', async () => {
    await http('POST', `/ai/jobs/${jobId}/cancel`, { token: user.token });
    expect((await http('GET', `/ai/jobs/${jobId}`, { token: user.token })).body.status).toBe(
      'SUCCEEDED',
    );
  });
  it('TC-AI-11 sinh thẻ nháp từ một bài học tạo job GENERATE_FLASHCARDS', async () => {
    const r = await http('POST', `/ai/courses/${courseId}/generate-flashcards`, {
      token: user.token,
      body: { lessonId, count: 5 },
    });
    expect(r.status).toBe(201);
    expect(r.body.type).toBe('GENERATE_FLASHCARDS');
    const done = await waitJob(user.token, r.body.id);
    expect(done.status).toBe('SUCCEEDED');
    const drafts = await http('GET', `/flashcards/drafts?aiJobId=${r.body.id}`, {
      token: user.token,
    });
    expect(drafts.body.drafts.length).toBeGreaterThan(0);
    expect(drafts.body.drafts[0]).toMatchObject({
      front: expect.any(String),
      back: expect.any(String),
    });
  });
  it('TC-AI-12 sinh thẻ nháp phải chọn đúng một nguồn (bài học hoặc tài liệu)', async () => {
    const r = await http('POST', `/ai/courses/${courseId}/generate-flashcards`, {
      token: user.token,
      body: { count: 5 },
    });
    expect(r.status).toBe(400);
  });
});
