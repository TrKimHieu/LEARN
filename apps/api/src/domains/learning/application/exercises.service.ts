import { Injectable } from '@nestjs/common';
import { fuzzyMatch, normalize } from '../../../core/answer-match';
import type { Prisma } from '@learn/db';
import type {
  CheckAnswerInput,
  CheckResult,
  ExerciseNavItem,
  ExerciseRead,
  SubmitExerciseInput,
  SubmissionResult,
} from '@learn/contracts';
import { recordAnswers, recordMastery } from '../../../core/srs/memory-store';
import { ApiError } from '../../../core/exceptions/errors';
import { PrismaService } from '../../../infra/services';
import { ExerciseRepository } from '../infrastructure/repositories/exercise.repository';
import { SubmissionRepository } from '../infrastructure/repositories/submission.repository';
import { LearningProgressRepository } from '../infrastructure/repositories/learning-progress.repository';
import { LessonRepository } from '../infrastructure/repositories/lesson.repository';
import { isLessonComplete } from './lesson-completion';
import {
  idempotencyKeyReused,
  isIdempotencyKeyViolation,
  submissionFingerprint,
} from './submit-idempotency';
import { GameService } from '../../gamification/application/game.service';
import { XpService } from '../../gamification/application/xp.service';

export interface GradedAnswer {
  questionId: string;
  isCorrect: boolean;
  correctAnswer: unknown;
  explanation: string | null;
  pointsEarned: number;
}

export interface GradedResult {
  score: number;
  maxScore: number;
  passed: boolean;
  percent: number;
  results: GradedAnswer[];
}

type SubmittedAnswer = SubmitExerciseInput['answers'][number];

/** Điểm luôn quy về thang 100 khi lưu Submission — đọc ở progress/courses service. */
const SCORE_SCALE = 100;

/** Số lần thử lại khi hai lượt nộp song song giành cùng `attemptNo`. */
const ATTEMPT_CONFLICT_RETRIES = 3;

const isUniqueViolation = (e: unknown): boolean =>
  !!e && typeof e === 'object' && (e as { code?: unknown }).code === 'P2002';

@Injectable()
export class ExercisesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lessons: LessonRepository,
    private readonly exercises: ExerciseRepository,
    private readonly submissions: SubmissionRepository,
    private readonly progress: LearningProgressRepository,
    private readonly xp: XpService,
    private readonly game: GameService,
  ) {}

  /**
   * Một bài tập của bài học (mặc định bài đầu) + tổng quan mọi bài tập để điều hướng.
   * Trước đây chỉ đọc được bài đầu tiên: bài tập 2–5 AI sinh ra nằm chết trong DB.
   */
  async getExerciseRead(
    userId: string,
    lessonId: string,
    exerciseId?: string,
  ): Promise<ExerciseRead> {
    await this.assertLessonAccess(userId, lessonId);
    const exercise = await this.exercises.findForLesson(lessonId, exerciseId);
    if (!exercise) throw ApiError.notFound('Không có bài tập này trong bài học.');

    const [best, nav] = await Promise.all([
      this.submissions.findBest(userId, exercise.id),
      this.exerciseNav(userId, lessonId),
    ]);

    return {
      id: exercise.id,
      title: exercise.title,
      instruction: exercise.instruction,
      difficulty: exercise.difficulty as ExerciseRead['difficulty'],
      passScore: exercise.passScore,
      orderIndex: exercise.orderIndex,
      questions: exercise.questions.map((q) => ({
        id: q.id,
        orderIndex: q.orderIndex,
        type: q.type as ExerciseRead['questions'][number]['type'],
        prompt: q.prompt,
        points: q.points,
        // KHÔNG lộ isCorrect / correctAnswer trước khi nộp `[SPEC]`
        options: q.options.map((o) => ({
          id: o.id,
          orderIndex: o.orderIndex,
          label: o.label,
          content: o.content,
        })),
        payload: (q.payload ?? null) as ExerciseRead['questions'][number]['payload'],
      })),
      bestSubmission: best
        ? {
            attemptNo: best.attemptNo,
            score: best.score,
            maxScore: best.maxScore,
            createdAt: best.createdAt.toISOString(),
          }
        : null,
      exercises: nav,
    };
  }

  private async exerciseNav(userId: string, lessonId: string): Promise<ExerciseNavItem[]> {
    const list = await this.exercises.listForLesson(lessonId);
    const best = await this.submissions.bestScoresForExercises(
      userId,
      list.map((e) => e.id),
    );
    return list.map((e) => {
      const bestScore = best.get(e.id) ?? null;
      return {
        id: e.id,
        title: e.title,
        orderIndex: e.orderIndex,
        difficulty: e.difficulty as ExerciseNavItem['difficulty'],
        questionCount: e._count.questions,
        passScore: e.passScore,
        bestScore,
        passed: bestScore !== null && bestScore >= e.passScore,
      };
    });
  }

  /** Luyện tập: chấm đúng một câu, không ghi gì vào DB. */
  async check(userId: string, lessonId: string, input: CheckAnswerInput): Promise<CheckResult> {
    await this.assertLessonAccess(userId, lessonId);
    const exercise = await this.exercises.findForLesson(lessonId, input.exerciseId);
    if (!exercise) throw ApiError.notFound('Không có bài tập này trong bài học.');
    const q = exercise.questions.find((x) => x.id === input.answer.questionId);
    if (!q) throw ApiError.badRequest('Câu hỏi không thuộc bài tập.');
    const chunk = q.sourceChunkId ? await this.exercises.findChunk(q.sourceChunkId) : null;
    return {
      questionId: q.id,
      isCorrect: gradeAnswer(q, input.answer).isCorrect,
      correctAnswer: publicCorrectAnswer(q),
      explanation: q.explanation,
      source: sourceOf(chunk),
    };
  }

  /**
   * Chấm điểm ngay tại server, lưu 1 bản ghi, trả kết quả kèm đáp án — HANDBOOK §7.4.
   *
   * `idempotencyKey` (header `Idempotency-Key`): cùng người dùng + cùng key trả lại đúng kết quả
   * lần đầu; cùng key nhưng nội dung khác → 409. Kết quả được lưu cùng transaction với Submission,
   * nên ai thấy bản ghi cũng thấy kết quả của nó.
   */
  async submit(
    userId: string,
    lessonId: string,
    input: SubmitExerciseInput,
    idempotencyKey: string | null = null,
  ): Promise<SubmissionResult> {
    const lesson = await this.assertLessonAccess(userId, lessonId);
    const requestHash = idempotencyKey ? submissionFingerprint(lessonId, input) : null;
    if (idempotencyKey && requestHash) {
      const prior = await this.replay(userId, idempotencyKey, requestHash);
      if (prior) return prior;
    }
    const exercise = await this.exercises.findForLesson(lessonId, input.exerciseId);
    if (!exercise) throw ApiError.notFound('Không có bài tập này trong bài học.');

    const questions = exercise.questions;
    // Chống gian lận: mọi questionId phải thuộc exercise này.
    const questionIds = new Set(questions.map((q) => q.id));
    for (const a of input.answers) {
      if (!questionIds.has(a.questionId)) throw ApiError.badRequest('Câu hỏi không thuộc bài tập.');
    }

    // Một Map dựng một lần, thay cho `input.answers.find()` lặp lại trong hai vòng lặp
    // riêng biệt (O(số câu hỏi × số đáp án) mỗi lượt nộp).
    const answerByQuestion = new Map<string, SubmittedAnswer>(
      input.answers.map((a) => [a.questionId, a]),
    );

    const { results, percent, passed } = gradeSubmission(questions, answerByQuestion, {
      passScore: exercise.passScore,
    });

    const toResult = (created: {
      id: string;
      attemptNo: number;
      createdAt: Date;
      lessonCompleted: boolean;
      xpEarned: number;
    }): SubmissionResult => ({
      id: created.id,
      exerciseId: exercise.id,
      lessonCompleted: created.lessonCompleted,
      attemptNo: created.attemptNo,
      score: percent,
      maxScore: SCORE_SCALE,
      passed,
      createdAt: created.createdAt.toISOString(),
      xpEarned: created.xpEarned,
      results,
    });

    try {
      return await this.persistSubmission({
        userId,
        courseId: lesson.courseId,
        lessonId,
        exerciseId: exercise.id,
        percent,
        passed,
        durationMs: input.durationMs ?? null,
        results,
        answerByQuestion,
        idempotency:
          idempotencyKey && requestHash ? { key: idempotencyKey, requestHash } : undefined,
        toResult,
      });
    } catch (e) {
      // Lượt song song cùng key đã ghi trước: trả kết quả của lượt đó thay vì lỗi.
      if (idempotencyKey && requestHash && isIdempotencyKeyViolation(e)) {
        const prior = await this.replay(userId, idempotencyKey, requestHash);
        if (prior) return prior;
      }
      throw e;
    }
  }

  /** Kết quả đã lưu của lượt nộp cùng key; `null` khi chưa có. Khác nội dung → 409. */
  private async replay(
    userId: string,
    key: string,
    requestHash: string,
  ): Promise<SubmissionResult | null> {
    const prior = await this.submissions.findByIdempotencyKey(userId, key);
    if (!prior) return null;
    if (prior.requestHash !== requestHash || !prior.response) throw idempotencyKeyReused();
    return prior.response as unknown as SubmissionResult;
  }

  /**
   * Ghi Submission + SubmissionAnswer + LearningProgress trong MỘT transaction.
   *
   * Hai lỗi thật đã sửa ở đây:
   *
   * 1. `attemptNo` trước đây được tính bằng `aggregate(_max)` **ngoài** transaction rồi `+1`.
   *    Hai lượt nộp song song (bấm "Nộp bài" hai lần, hoặc tab đôi) đọc cùng một `_max` nên
   *    cùng chọn một `attemptNo`, đụng `@@unique([userId, exerciseId, attemptNo])`. Lỗi Prisma
   *    P2002 khi đó rơi vào nhánh fallback của error filter và trả **500** — người dùng mất
   *    bài làm. Nay tính trong transaction và thử lại khi đụng khoá: lượt thứ hai nhận
   *    `attemptNo` kế tiếp thay vì lỗi.
   *
   * 2. `upsertProgress()` nhận `tx` nhưng gọi `prisma.*` toàn cục, tức là **nằm ngoài**
   *    transaction. Transaction rollback (ví dụ một `submissionAnswer` lỗi) vẫn để lại
   *    LearningProgress đã ghi — bài học hiện "Hoàn thành" mà không có Submission nào.
   */
  private async persistSubmission(args: {
    userId: string;
    courseId: string;
    lessonId: string;
    exerciseId: string;
    percent: number;
    passed: boolean;
    durationMs: number | null;
    results: GradedAnswer[];
    answerByQuestion: Map<string, SubmittedAnswer>;
    idempotency?: { key: string; requestHash: string };
    toResult: (created: {
      id: string;
      attemptNo: number;
      createdAt: Date;
      lessonCompleted: boolean;
      xpEarned: number;
    }) => SubmissionResult;
  }): Promise<SubmissionResult> {
    for (let retry = 0; ; retry++) {
      try {
        return await this.prisma.client.$transaction(async (tx) => {
          const created = await this.submissions.createWithAnswers(tx, {
            userId: args.userId,
            exerciseId: args.exerciseId,
            percent: args.percent,
            maxScore: SCORE_SCALE,
            durationMs: args.durationMs,
            idempotency: args.idempotency,
            results: args.results.map((r) => ({
              questionId: r.questionId,
              rawAnswer: rawAnswerOf(args.answerByQuestion.get(r.questionId)),
              isCorrect: r.isCorrect,
              pointsEarned: r.pointsEarned,
              explanation: r.explanation,
            })),
          });

          // Luật hoàn thành tính SAU khi ghi lượt này, trong cùng transaction — điểm vừa nộp
          // phải được tính, và hai lượt nộp song song ở hai bài tập khác nhau không bỏ sót nhau.
          const siblings = await this.exercises.listForLesson(args.lessonId, tx);
          const best = await this.submissions.bestScoresForExercises(
            args.userId,
            siblings.map((e) => e.id),
            tx,
          );
          const lessonComplete = isLessonComplete(siblings, best);

          await this.progress.upsertAfterSubmission(tx, {
            userId: args.userId,
            courseId: args.courseId,
            lessonId: args.lessonId,
            percent: args.percent,
            lessonComplete,
          });

          // Ghi nhớ (G4): lỗi sai theo từng câu đã trả lời, độ thành thạo theo điểm cả lượt.
          const now = new Date();
          await recordAnswers(
            tx,
            args.userId,
            args.results
              .filter((r) => args.answerByQuestion.has(r.questionId))
              .map((r) => ({ questionId: r.questionId, isCorrect: r.isCorrect })),
            now,
          );
          await recordMastery(tx, args.userId, args.lessonId, args.percent, now);

          // XP cho lần nộp đầu trong ngày của bài tập này (khoá duy nhất chặn lần sau).
          const xpEarned = await this.xp.award(tx, {
            userId: args.userId,
            source: 'SUBMISSION',
            refId: args.exerciseId,
            passed: args.passed,
          });

          // Mất tim sau khi tính XP: lượt làm hết tim vẫn được XP đầy đủ, lượt sau mới giảm.
          const wrong = args.results.filter(
            (r) => !r.isCorrect && args.answerByQuestion.has(r.questionId),
          ).length;
          await this.game.changeHearts(tx, args.userId, -wrong, now);

          const result = args.toResult({
            ...created,
            lessonCompleted: lessonComplete,
            xpEarned,
          });
          if (args.idempotency) {
            await this.submissions.saveResponse(
              tx,
              created.id,
              result as unknown as Prisma.InputJsonValue,
            );
          }
          return result;
        });
      } catch (e) {
        // Đụng key idempotency không phải tranh `attemptNo`: thử lại vô ích, để `submit` phát lại.
        if (isIdempotencyKeyViolation(e)) throw e;
        if (isUniqueViolation(e) && retry < ATTEMPT_CONFLICT_RETRIES) continue;
        throw e;
      }
    }
  }

  private async assertLessonAccess(userId: string, lessonId: string) {
    const lesson = await this.lessons.assertAccessible(lessonId, userId);
    if (!lesson) throw ApiError.notFound('Không tìm thấy bài học.');
    return lesson;
  }
}

/** Hình dạng `rawAnswer` lưu xuống DB, theo từng loại câu hỏi. */
function rawAnswerOf(answer: SubmittedAnswer | undefined): Prisma.InputJsonValue {
  if (!answer) return {};
  switch (answer.type) {
    case 'MULTIPLE_CHOICE':
      return { optionId: answer.optionId };
    case 'TRUE_FALSE':
      return { value: answer.value };
    case 'MATCHING':
      return { pairs: answer.pairs };
    case 'ORDERING':
      return { order: answer.order };
    default:
      return { text: answer.text };
  }
}

interface GradableQuestion {
  id: string;
  type: string;
  points: number;
  correctAnswer: unknown;
  explanation: string | null;
  options: Array<{ id: string; isCorrect: boolean }>;
}

/**
 * Chấm trọn một lượt nộp. Hàm thuần — không chạm DB nên unit-test được trực tiếp.
 * Câu không trả lời tính 0 điểm nhưng vẫn xuất hiện trong `results` kèm đáp án đúng.
 */
export function gradeSubmission(
  questions: GradableQuestion[],
  answerByQuestion: Map<string, SubmittedAnswer>,
  opts: { passScore: number },
): { results: GradedAnswer[]; percent: number; passed: boolean } {
  // `|| 1` chặn chia cho 0 khi bài tập không có câu hỏi nào có điểm.
  const maxPoints = questions.reduce((sum, q) => sum + q.points, 0) || 1;
  let pointsEarned = 0;

  const results: GradedAnswer[] = questions.map((q) => {
    const answer = answerByQuestion.get(q.id);
    const isCorrect = answer ? gradeAnswer(q, answer).isCorrect : false;
    if (isCorrect) pointsEarned += q.points;
    return {
      questionId: q.id,
      isCorrect,
      correctAnswer: publicCorrectAnswer(q),
      explanation: q.explanation,
      pointsEarned: isCorrect ? q.points : 0,
    };
  });

  const percent = Math.round((pointsEarned / maxPoints) * SCORE_SCALE);
  return { results, percent, passed: percent >= opts.passScore };
}

/**
 * Đáp án đúng gửi về client SAU khi nộp. Trắc nghiệm luôn là `{ optionId }` suy từ
 * `AnswerOption.isCorrect` — chính nguồn dùng để chấm. Cột `correctAnswer` của câu trắc nghiệm
 * không đáng tin: worker lưu `{ correctIndex }`, seed lưu `{ optionId }`, còn web chỉ đọc
 * `optionId`, nên trước đây bài AI sinh không bao giờ được chỉ ra đáp án đúng ở màn kết quả.
 */
export function publicCorrectAnswer(q: GradableQuestion): unknown {
  if (q.type === 'MULTIPLE_CHOICE') {
    return { optionId: q.options.find((o) => o.isCorrect)?.id ?? null };
  }
  return q.correctAnswer;
}

export { normalize };

/** Chấm điểm 1 câu hỏi dựa trên type — logic thuần để unit-test. `[SPEC]` HANDBOOK §7.4. */
export function gradeAnswer(
  q: {
    id: string;
    type: string;
    correctAnswer: unknown;
    options: Array<{ id: string; isCorrect: boolean }>;
  },
  answer: SubmittedAnswer,
): { isCorrect: boolean } {
  const correct = q.correctAnswer as { optionId?: string; value?: boolean; acceptable?: string[] };
  switch (q.type) {
    case 'MULTIPLE_CHOICE':
      if (answer.type !== 'MULTIPLE_CHOICE') return { isCorrect: false };
      return { isCorrect: q.options.some((o) => o.id === answer.optionId && o.isCorrect) };
    case 'TRUE_FALSE':
      if (answer.type !== 'TRUE_FALSE') return { isCorrect: false };
      return { isCorrect: correct.value === answer.value };
    case 'SHORT_ANSWER':
    case 'FILL_BLANK':
      if (answer.type !== 'SHORT_ANSWER' && answer.type !== 'FILL_BLANK')
        return { isCorrect: false };
      return {
        isCorrect:
          q.type === 'FILL_BLANK'
            ? (correct.acceptable ?? []).map(normalize).includes(normalize(answer.text))
            : fuzzyMatch(answer.text, correct.acceptable ?? []),
      };
    case 'MATCHING': {
      if (answer.type !== 'MATCHING') return { isCorrect: false };
      // shortcut: đúng hết mới tính đúng (spec muốn điểm theo tỉ lệ cặp); nâng cấp khi chấm có điểm từng phần.
      const truth =
        (q.correctAnswer as { pairs?: Array<{ left: string; right: string }> }).pairs ?? [];
      const given = new Map(answer.pairs.map((p) => [normalize(p.left), normalize(p.right)]));
      return {
        isCorrect:
          truth.length > 0 &&
          answer.pairs.length === truth.length &&
          truth.every((p) => given.get(normalize(p.left)) === normalize(p.right)),
      };
    }
    case 'ORDERING': {
      if (answer.type !== 'ORDERING') return { isCorrect: false };
      const order = (q.correctAnswer as { order?: string[] }).order ?? [];
      return {
        isCorrect:
          order.length > 0 &&
          order.length === answer.order.length &&
          order.every((step, i) => normalize(step) === normalize(answer.order[i] ?? '')),
      };
    }
    default:
      return { isCorrect: false };
  }
}

/** Căn cứ của đáp án cho màn kiểm tra (spec 2.3): trích ≤300 ký tự đầu chunk, trang bắt đầu. */
export function sourceOf(
  chunk: { id: string; pageFrom: number | null; content: string } | null,
): CheckResult['source'] {
  return chunk
    ? { chunkId: chunk.id, page: chunk.pageFrom, quote: chunk.content.slice(0, 300) }
    : null;
}
