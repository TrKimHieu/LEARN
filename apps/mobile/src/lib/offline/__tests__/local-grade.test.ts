import { QueryClient } from '@tanstack/react-query';
import type { ExerciseRead } from '@/contracts';
import { applyLocalResult, checkLocally, gradeLocally } from '../local-grade';

/** Chấm trên máy bằng đáp án đã tải; không có đáp án thì trả null, không đoán. */

const tf = (questionId: string, value: boolean) => ({ type: 'TRUE_FALSE' as const, questionId, value });
let qc: QueryClient;
beforeEach(() => {
  qc = new QueryClient();
  qc.setQueryData(['courses', 'c1', 'answer-keys'], {
    keys: [
      { questionId: 'q1', correctAnswer: { value: true }, explanation: 'Vì…', source: null },
      { questionId: 'q2', correctAnswer: { value: false }, explanation: null, source: null },
    ],
  });
});
afterEach(() => qc.clear());

it('chấm một câu kèm đáp án và giải thích', () => {
  expect(checkLocally(qc, tf('q1', true))).toEqual({
    questionId: 'q1', isCorrect: true, correctAnswer: { value: true }, explanation: 'Vì…', source: null,
  });
  expect(checkLocally(qc, tf('q1', false))?.isCorrect).toBe(false);
  expect(checkLocally(qc, tf('q9', true))).toBeNull();
});

const exercise = {
  id: 'e1', passScore: 70, bestSubmission: { attemptNo: 2 },
  exercises: [{ id: 'e1', passed: false }],
  questions: [{ id: 'q1', points: 3 }, { id: 'q2', points: 1 }],
} as unknown as ExerciseRead;

it('chấm cả bài: điểm theo trọng số trên thang 100 như máy chủ', () => {
  const r = gradeLocally(qc, exercise, [tf('q1', true), tf('q2', true)])!;
  expect(r).toMatchObject({ exerciseId: 'e1', score: 75, maxScore: 100, passed: true, pending: true });
  expect(r.results.map((x) => [x.isCorrect, x.pointsEarned])).toEqual([[true, 3], [false, 0]]);
});

it('thiếu đáp án của một câu thì không chấm', () => {
  const more = { ...exercise, questions: [...exercise.questions, { id: 'q9', points: 1 }] } as ExerciseRead;
  expect(gradeLocally(qc, more, [tf('q1', true)])).toBeNull();
});

it('ghi tiến độ của bài nộp đang chờ lên cache: danh sách bài, lộ trình, bài tập', () => {
  const lesson = { id: 'l1', progressStatus: 'IN_PROGRESS', bestScore: 40 };
  qc.setQueryData(['courses', 'c1', 'lessons'], { lessons: [lesson, { id: 'l2', progressStatus: 'NOT_STARTED' }] });
  qc.setQueryData(['courses', 'c1', 'lessons', 'l1'], { id: 'l1', progress: { status: 'IN_PROGRESS' } });
  qc.setQueryData(['courses', 'c1', 'path'], {
    units: [{ lessons: [lesson, { id: 'l2', progressStatus: 'NOT_STARTED' }], completedCount: 0, lessonCount: 2 }],
  });
  qc.setQueryData(['lessons', 'l1', 'exercise', 'first'], { ...exercise, exercises: [{ id: 'e1', passed: false, bestScore: 40 }] });
  const result = gradeLocally(qc, exercise, [tf('q1', true), tf('q2', true)])!;
  applyLocalResult(qc, 'c1', 'l1', result);

  const { lessons } = qc.getQueryData<{ lessons: unknown[] }>(['courses', 'c1', 'lessons'])!;
  expect(lessons).toEqual([
    { id: 'l1', progressStatus: 'COMPLETED', bestScore: 75 },
    { id: 'l2', progressStatus: 'NOT_STARTED' },
  ]);
  expect(qc.getQueryData(['courses', 'c1', 'lessons', 'l1'])).toMatchObject({ progress: { status: 'COMPLETED' } });
  expect(qc.getQueryData(['courses', 'c1', 'path'])).toMatchObject({
    units: [{ completedCount: 1, lessons: [{ progressStatus: 'COMPLETED' }, {}] }],
  });
  expect(qc.getQueryData(['lessons', 'l1', 'exercise', 'first'])).toMatchObject({
    bestSubmission: { attemptNo: 3, score: 75 },
    exercises: [{ id: 'e1', passed: true, bestScore: 75 }],
  });
});

it('chưa đạt: không hạ điểm cao nhất, không đánh dấu hoàn thành', () => {
  qc.setQueryData(['courses', 'c1', 'lessons'], { lessons: [{ id: 'l1', progressStatus: 'IN_PROGRESS', bestScore: 60 }] });
  applyLocalResult(qc, 'c1', 'l1', gradeLocally(qc, exercise, [tf('q2', false)])!);
  expect(qc.getQueryData(['courses', 'c1', 'lessons'])).toEqual({
    lessons: [{ id: 'l1', progressStatus: 'IN_PROGRESS', bestScore: 60 }],
  });
});
