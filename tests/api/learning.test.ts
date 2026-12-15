import { beforeAll, describe, expect, it } from 'vitest';
import {
  assertLocal,
  courseWithLessons,
  http,
  registerUser,
  uuid,
  ZERO_UUID,
  type TestUser,
  type Json,
} from './helpers';

beforeAll(assertLocal);

describe('Học tập: bài học, bài tập, tiến độ', () => {
  let user: TestUser;
  let courseId: string;
  let lessonId: string;
  let exercise: Json;
  let correctOptionId: string;
  let wrongOptionId: string;

  const mc = (qid: string, optionId: string) => ({
    type: 'MULTIPLE_CHOICE',
    questionId: qid,
    optionId,
  });

  beforeAll(async () => {
    user = await registerUser('learn');
    const c = await courseWithLessons(user.token);
    courseId = c.course.id;
    lessonId = c.lessons[0].id;
    exercise = (await http('GET', `/lessons/${lessonId}/exercise`, { token: user.token })).body;
    const q = exercise.questions[0];
    for (const o of q.options) {
      const r = await http('POST', `/lessons/${lessonId}/exercise/check`, {
        token: user.token,
        body: { exerciseId: exercise.id, answer: mc(q.id, o.id) },
      });
      if (r.body.isCorrect) correctOptionId = o.id;
      else wrongOptionId = o.id;
    }
  });

  it('TC-LEARN-01 danh sách bài học của khóa có tiêu đề, thứ tự và trạng thái tiến độ', async () => {
    const r = await http('GET', `/courses/${courseId}/lessons`, { token: user.token });
    expect(r.status).toBe(200);
    expect(r.body.lessons[0]).toMatchObject({
      id: lessonId,
      orderIndex: 0,
      progressStatus: 'NOT_STARTED',
    });
  });
  it('TC-LEARN-02 chi tiết bài học có nội dung Markdown', async () => {
    const r = await http('GET', `/courses/${courseId}/lessons/${lessonId}`, { token: user.token });
    expect(r.status).toBe(200);
    expect(r.body.contentMd).toContain('#');
    expect(r.body.title).toBeTruthy();
  });
  it('TC-LEARN-03 bài học có nguồn trích dẫn trỏ về tài liệu gốc', async () => {
    const r = await http('GET', `/courses/${courseId}/lessons/${lessonId}/sources`, {
      token: user.token,
    });
    expect(r.status).toBe(200);
    expect(r.body.sources[0]).toMatchObject({ filename: 'ghi-chu.txt' });
    expect(r.body.sources[0].excerpt.length).toBeGreaterThan(0);
  });
  it('TC-LEARN-04 bài học không tồn tại trả 404', async () => {
    expect(
      (await http('GET', `/courses/${courseId}/lessons/${ZERO_UUID}`, { token: user.token }))
        .status,
    ).toBe(404);
  });
  it('TC-LEARN-05 bài học của khóa khác không đọc được qua courseId sai', async () => {
    const other = await courseWithLessons((await registerUser('learn-o')).token);
    const r = await http('GET', `/courses/${other.course.id}/lessons/${lessonId}`, {
      token: user.token,
    });
    expect(r.status).toBe(404);
  });
  it('TC-LEARN-06 đọc bài tập trả câu hỏi và các lựa chọn, không lộ đáp án đúng', async () => {
    expect(exercise.questions.length).toBeGreaterThan(0);
    expect(exercise.questions[0].options.length).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(exercise)).not.toMatch(/isCorrect|correctAnswer/);
  });
  it('TC-LEARN-07 kiểm tra từng câu: đáp án đúng trả isCorrect true', async () => {
    const q = exercise.questions[0];
    const r = await http('POST', `/lessons/${lessonId}/exercise/check`, {
      token: user.token,
      body: { exerciseId: exercise.id, answer: mc(q.id, correctOptionId) },
    });
    expect(r.status).toBeLessThan(300);
    expect(r.body.isCorrect).toBe(true);
  });
  it('TC-LEARN-08 Idempotency-Key là tùy chọn khi nộp bài (thiếu khóa vẫn chấm được)', async () => {
    const q = exercise.questions[0];
    const r = await http('POST', `/lessons/${lessonId}/exercise/submit`, {
      token: user.token,
      body: { exerciseId: exercise.id, answers: [mc(q.id, wrongOptionId)] },
    });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ passed: false, attemptNo: 1 });
  });
  it('TC-LEARN-09 nộp sai: kết quả cho biết đáp án đúng và điểm 0', async () => {
    const q = exercise.questions[0];
    const r = await http('POST', `/lessons/${lessonId}/exercise/submit`, {
      token: user.token,
      body: { exerciseId: exercise.id, answers: [mc(q.id, wrongOptionId)] },
    });
    expect(r.body.score).toBe(0);
    expect(r.body.results[0].isCorrect).toBe(false);
    expect(r.body.results[0].correctAnswer).not.toBeNull();
  });
  it('TC-LEARN-10 số lần làm (attemptNo) tăng dần theo từng lượt nộp', async () => {
    const q = exercise.questions[0];
    const a = await http('POST', `/lessons/${lessonId}/exercise/submit`, {
      token: user.token,
      body: { exerciseId: exercise.id, answers: [mc(q.id, wrongOptionId)] },
    });
    const b = await http('POST', `/lessons/${lessonId}/exercise/submit`, {
      token: user.token,
      body: { exerciseId: exercise.id, answers: [mc(q.id, wrongOptionId)] },
    });
    expect(b.body.attemptNo).toBe(a.body.attemptNo + 1);
  });
  it('TC-LEARN-11 nộp cùng Idempotency-Key trả lại đúng kết quả cũ, không tạo lượt mới', async () => {
    const q = exercise.questions[0];
    const key = uuid();
    const body = { exerciseId: exercise.id, answers: [mc(q.id, wrongOptionId)] };
    const a = await http('POST', `/lessons/${lessonId}/exercise/submit`, {
      token: user.token,
      body,
      headers: { 'Idempotency-Key': key },
    });
    const b = await http('POST', `/lessons/${lessonId}/exercise/submit`, {
      token: user.token,
      body,
      headers: { 'Idempotency-Key': key },
    });
    expect(b.body.id).toBe(a.body.id);
    expect(b.body.attemptNo).toBe(a.body.attemptNo);
  });
  it('TC-LEARN-12 Idempotency-Key sai định dạng (ngoài 8–128 ký tự chữ, số, - hoặc _) bị từ chối', async () => {
    const q = exercise.questions[0];
    const r = await http('POST', `/lessons/${lessonId}/exercise/submit`, {
      token: user.token,
      body: { exerciseId: exercise.id, answers: [mc(q.id, wrongOptionId)] },
      headers: { 'Idempotency-Key': 'sai dinh dang!' },
    });
    expect(r.status).toBe(400);
  });
  it('TC-LEARN-13 trả lời trùng một câu hỏi bị từ chối 400', async () => {
    const q = exercise.questions[0];
    const r = await http('POST', `/lessons/${lessonId}/exercise/submit`, {
      token: user.token,
      body: {
        exerciseId: exercise.id,
        answers: [mc(q.id, wrongOptionId), mc(q.id, correctOptionId)],
      },
    });
    expect(r.status).toBe(400);
  });
  it('TC-LEARN-14 mảng đáp án rỗng bị từ chối 400', async () => {
    const r = await http('POST', `/lessons/${lessonId}/exercise/submit`, {
      token: user.token,
      body: { exerciseId: exercise.id, answers: [] },
    });
    expect(r.status).toBe(400);
  });
  it('TC-LEARN-15 nộp đúng hết thì đạt, hoàn thành bài và cộng XP', async () => {
    const answers = exercise.questions.map((q: Json) => {
      return mc(q.id, correctOptionId);
    });
    const r = await http('POST', `/lessons/${lessonId}/exercise/submit`, {
      token: user.token,
      body: { exerciseId: exercise.id, answers },
    });
    expect(r.status).toBe(201);
    expect(r.body.passed).toBe(true);
    expect(r.body.lessonCompleted).toBe(true);
    const ov = await http('GET', '/progress/overview', { token: user.token });
    expect(ov.body.completedLessons).toBe(1);
    expect(ov.body.xpTotal).toBeGreaterThan(0);
  });
  it('TC-LEARN-16 tiến độ tổng quan phản ánh số khóa, số bài và chuỗi ngày học', async () => {
    const r = await http('GET', '/progress/overview', { token: user.token });
    expect(r.body).toMatchObject({ courseCount: 1, totalLessons: 1, dailyXpCap: 100 });
    expect(r.body.activeStreak).toBeGreaterThanOrEqual(1);
  });
  it('TC-LEARN-17 tiến độ theo khóa học: bài đã hoàn thành có trạng thái COMPLETED', async () => {
    const r = await http('GET', `/progress/course/${courseId}`, { token: user.token });
    expect(r.body.lessons[0].status).toBe('COMPLETED');
    const list = await http('GET', '/progress/courses', { token: user.token });
    expect(list.body.courses[0]).toMatchObject({ courseId, completed: 1, total: 1, percent: 100 });
  });
  it('TC-LEARN-18 lịch sử học có các lượt nộp bài', async () => {
    const r = await http('GET', '/progress/history', { token: user.token });
    expect(r.status).toBe(200);
    expect(r.body.items.length).toBeGreaterThan(0);
  });
  it('TC-LEARN-19 sửa nội dung bài học: tiêu đề dưới 5 ký tự bị từ chối, hợp lệ thì lưu', async () => {
    const bad = await http('PATCH', `/courses/${courseId}/lessons/${lessonId}`, {
      token: user.token,
      body: { title: 'abc' },
    });
    expect(bad.status).toBe(400);
    const ok = await http('PATCH', `/courses/${courseId}/lessons/${lessonId}`, {
      token: user.token,
      body: { title: 'Bài học đã đổi tên' },
    });
    expect(ok.status).toBe(200);
    expect(
      (await http('GET', `/courses/${courseId}/lessons/${lessonId}`, { token: user.token })).body
        .title,
    ).toBe('Bài học đã đổi tên');
  });
  it('TC-LEARN-20 sắp xếp lại bài học yêu cầu danh sách UUID hợp lệ', async () => {
    expect(
      (
        await http('PATCH', `/courses/${courseId}/lessons/reorder`, {
          token: user.token,
          body: { lessonIds: [] },
        })
      ).status,
    ).toBe(400);
    const ok = await http('PATCH', `/courses/${courseId}/lessons/reorder`, {
      token: user.token,
      body: { lessonIds: [lessonId] },
    });
    expect(ok.status).toBeLessThan(300);
  });
  it('TC-LEARN-21 xóa bài học rồi không còn trong danh sách', async () => {
    const u = await registerUser('learn-d');
    const c = await courseWithLessons(u.token);
    const del = await http('DELETE', `/courses/${c.course.id}/lessons/${c.lessons[0].id}`, {
      token: u.token,
    });
    expect(del.status).toBeLessThan(300);
    const list = await http('GET', `/courses/${c.course.id}/lessons`, { token: u.token });
    expect(list.body.lessons.some((l: Json) => l.id === c.lessons[0].id)).toBe(false);
  });
});
