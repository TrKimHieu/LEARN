import type { QueryClient } from '@tanstack/react-query';
import {
  gradeWithKey,
  type CheckResult,
  type CourseAnswerKeys,
  type CoursePath,
  type ExerciseRead,
  type LessonRead,
  type LessonSummary,
  type SubmissionResult,
  type SubmitExerciseInput,
} from '@/contracts';

type Answer = SubmitExerciseInput['answers'][number];
type Key = CourseAnswerKeys['keys'][number];

/** `pending`: máy tự chấm, bài nộp còn chờ gửi; điểm chính thức do máy chủ chấm lại. */
export type LocalSubmission = SubmissionResult & { pending?: boolean };

/** Thang điểm của máy chủ (`SCORE_SCALE`). */
const MAX_SCORE = 100;

function findKey(qc: QueryClient, questionId: string): Key | undefined {
  return qc
    .getQueriesData<CourseAnswerKeys>({
      queryKey: ['courses'],
      predicate: (q) => q.queryKey[2] === 'answer-keys',
    })
    .flatMap(([, data]) => data?.keys ?? [])
    .find((k) => k.questionId === questionId);
}

/** Chấm một câu bằng đáp án đã tải; null khi khoá của câu này chưa tải về máy. */
export function checkLocally(qc: QueryClient, answer: Answer): CheckResult | null {
  const key = findKey(qc, answer.questionId);
  return key ? { ...key, isCorrect: gradeWithKey(answer.type, key.correctAnswer, answer) } : null;
}

/** Chấm cả bài như máy chủ; null khi thiếu đáp án của bất kỳ câu nào. */
export function gradeLocally(
  qc: QueryClient,
  exercise: ExerciseRead,
  answers: readonly Answer[],
): LocalSubmission | null {
  const byQuestion = new Map(answers.map((a) => [a.questionId, a]));
  const results: SubmissionResult['results'] = [];
  for (const q of exercise.questions) {
    const key = findKey(qc, q.id);
    if (!key) return null;
    const answer = byQuestion.get(q.id);
    const isCorrect = answer ? gradeWithKey(answer.type, key.correctAnswer, answer) : false;
    results.push({
      questionId: q.id,
      isCorrect,
      correctAnswer: key.correctAnswer,
      explanation: key.explanation,
      pointsEarned: isCorrect ? q.points : 0,
    });
  }
  const max = exercise.questions.reduce((n, q) => n + q.points, 0);
  const score = max > 0 ? Math.round((results.reduce((n, r) => n + r.pointsEarned, 0) / max) * MAX_SCORE) : 0;
  const passed = score >= exercise.passScore;
  return {
    id: '',
    exerciseId: exercise.id,
    lessonCompleted: passed && exercise.exercises.every((e) => e.passed || e.id === exercise.id),
    attemptNo: (exercise.bestSubmission?.attemptNo ?? 0) + 1,
    score,
    maxScore: MAX_SCORE,
    passed,
    createdAt: new Date().toISOString(),
    results,
    pending: true,
  };
}

type LessonProgress = Pick<LessonSummary, 'progressStatus' | 'bestScore'>;

/** Ghi tiến độ của một bài lên danh sách bài, lộ trình và trang bài đang có trên máy. */
export function patchLessonProgress(
  qc: QueryClient,
  courseId: string,
  lessonId: string,
  change: (old: LessonProgress) => LessonProgress,
) {
  const patch = <L extends LessonSummary>(l: L): L => (l.id === lessonId ? { ...l, ...change(l) } : l);
  qc.setQueryData<{ lessons: LessonSummary[] }>(
    ['courses', courseId, 'lessons'],
    (old) => old && { lessons: old.lessons.map(patch) },
  );
  qc.setQueryData<CoursePath>(['courses', courseId, 'path'], (old) =>
    old && {
      ...old,
      units: old.units.map((u) => {
        const lessons = u.lessons.map(patch);
        return { ...u, lessons, completedCount: lessons.filter((l) => l.progressStatus === 'COMPLETED').length };
      }),
    },
  );
  qc.setQueryData<LessonRead>(['courses', courseId, 'lessons', lessonId], (old) =>
    old && {
      ...old,
      progress: {
        ...old.progress,
        status: change({ progressStatus: old.progress.status, bestScore: null }).progressStatus,
      },
    },
  );
}

/** Áp kết quả máy tự chấm lên cache trong lúc bài nộp chờ gửi; máy chủ nhận xong thì tải lại. */
export function applyLocalResult(qc: QueryClient, courseId: string, lessonId: string, r: LocalSubmission) {
  const best = (old: number | null) => Math.max(old ?? 0, r.score);
  patchLessonProgress(qc, courseId, lessonId, (l) => ({
    progressStatus: r.lessonCompleted ? 'COMPLETED' : l.progressStatus,
    bestScore: best(l.bestScore),
  }));
  qc.setQueriesData<ExerciseRead>({ queryKey: ['lessons', lessonId, 'exercise'] }, (old) =>
    old && {
      ...old,
      bestSubmission:
        old.id !== r.exerciseId || (old.bestSubmission && old.bestSubmission.score > r.score)
          ? old.bestSubmission
          : { attemptNo: r.attemptNo, score: r.score, maxScore: r.maxScore, createdAt: r.createdAt },
      exercises: old.exercises.map((e) =>
        e.id === r.exerciseId ? { ...e, passed: e.passed || r.passed, bestScore: best(e.bestScore) } : e,
      ),
    },
  );
}
