import { Injectable } from '@nestjs/common';
import type { AIJob, Prisma } from '@learn/db';
import type { GenerateFlashcardsInput, GenerateLessonsInput } from '@learn/contracts';
import { env } from '../../../environment';
import { ApiError } from '../../../core/exceptions/errors';
import { QueueService } from '../../../infra/services';
import { UsageService } from '../../subscriptions/application/usage.service';
import { CourseRepository } from '../../courses/infrastructure/repositories/course.repository';
import { DocumentRepository } from '../../documents/infrastructure/repositories/document.repository';
import {
  AIJobRepository,
  type AIJobTypeName,
} from '../infrastructure/repositories/ai-job.repository';
import { GenerationRunRepository } from '../infrastructure/repositories/generation-run.repository';

export type { AIJobTypeName } from '../infrastructure/repositories/ai-job.repository';

interface JobLike {
  id: string;
  courseId: string;
  documentId: string | null;
  type: AIJobTypeName;
  status: string;
  progress: number;
  progressLabel: string | null;
  error: unknown;
  attempt: number;
  inputParams: unknown;
  queuedAt: Date;
  startedAt: Date | null;
  finishedAt: Date | null;
}

/** Thoát transaction (rollback, không trừ hạn mức) khi đã có job cùng tham số đang chạy. */
class PendingJob extends Error {
  constructor(readonly job: AIJob) {
    super('PENDING_JOB');
  }
}

@Injectable()
export class AiService {
  constructor(
    private readonly usage: UsageService,
    private readonly queue: QueueService,
    private readonly courses: CourseRepository,
    private readonly documents: DocumentRepository,
    private readonly jobs: AIJobRepository,
    private readonly runs: GenerationRunRepository,
  ) {}

  /** Tạo job sinh bài học — HANDBOOK §8.2. Idempotent theo (courseId, inputParams) khi tạo. */
  async generateLessons(userId: string, courseId: string, input: GenerateLessonsInput) {
    const course = await this.courses.findWritable(courseId, userId);
    if (!course) throw ApiError.notFound('Không tìm thấy khóa học.');
    if (input.documentIds?.length) {
      // Phải lọc theo CẢ `courseId` lẫn `uploaderId`. Bản trước chỉ lọc `uploaderId`, nên
      // người dùng truyền được id tài liệu của khoá học KHÁC của chính mình vào job này —
      // đúng thông điệp lỗi đang hứa ("không thuộc khóa học của bạn") thì lại không kiểm.
      // Hệ quả: bài học của khoá A sinh ra từ nội dung khoá B.
      const owned = await this.documents.countOwnedInCourse(userId, courseId, input.documentIds);
      // `count` trên tập id đã khử trùng lặp; so với Set để id lặp lại không làm lệch kết quả.
      if (owned !== new Set(input.documentIds).size)
        throw ApiError.notFound('Có tài liệu không thuộc khóa học của bạn.');
    }

    // Từ chối ngay ở API khi không có tài liệu nào đã trích xuất xong: nếu để worker phát hiện
    // thì AIJob vẫn được tạo và hạn mức vẫn bị trừ cho một job chắc chắn thất bại.
    if (!(await this.documents.countExtractedInCourse(userId, courseId, input.documentIds)))
      throw ApiError.conflict('Chưa có tài liệu nào sẵn sàng trong khóa học này để sinh bài học.');

    const params = {
      documentIds: input.documentIds ?? [],
      language: input.language ?? course.language,
      difficulty: input.difficulty ?? 'MEDIUM',
    };

    // Chống nộp trùng: một job đang chạy cho course+params. Đọc ngoài transaction là đủ —
    // đây là đường tắt cho trường hợp thường gặp (bấm nút hai lần), không phải hàng rào.
    const existing = await this.jobs.findPendingGenerate(courseId, userId, params);
    if (existing) return this.summary(existing);

    // Tạo job và trừ hạn mức trong cùng một transaction. Đẩy vào BullMQ **sau** khi commit:
    // một job trong queue trỏ tới AIJob vừa bị rollback sẽ chạy rồi tự bỏ qua, nhưng vẫn tốn
    // một vòng worker và một dòng log khó hiểu.
    const { job, fresh } = await this.createOnce(
      userId,
      courseId,
      params,
      'GENERATE_LESSONS',
      (tx) =>
        this.jobs.create(
          {
            courseId,
            requestedById: userId,
            type: 'GENERATE_LESSONS',
            // Không dùng key cố định theo course+params mãi mãi — job cũ SUCCEEDED/FAILED/CANCELLED
            // thì đây là lượt sinh MỚI, hợp lệ, phải tạo được job mới. Việc chống nộp trùng thật sự
            // nằm ở truy vấn `existing` phía trên (chỉ chặn khi có job QUEUED/RUNNING);
            // `idempotencyKey` chỉ cần duy nhất trong cùng một khoảnh khắc.
            idempotencyKey: `gen:${courseId}:${JSON.stringify(params)}:${Date.now()}`,
            params,
            queuedAt: new Date(),
          },
          tx,
        ),
    );

    if (!fresh) return this.summary(job);
    await this.queue.lessonGenerate.add(
      'GENERATE_LESSONS',
      { aiJobId: job.id, courseId, userId, params },
      { jobId: `gen-${job.id}`, attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
    );

    return this.summary(job);
  }

  /**
   * Sinh một chương theo yêu cầu (spec §4 1.1, E5): chương PENDING/FAILED → job GENERATE_UNIT, trừ
   * `UNITS_GENERATED` (hạn mức theo ngày). Đang có job cho chương thì trả job đó, không trừ thêm.
   */
  async generateUnit(userId: string, unitId: string) {
    const unit = await this.jobs.findWritableUnit(unitId, userId);
    if (!unit) throw ApiError.notFound('Không tìm thấy chương.');
    const active = await this.jobs.findActiveUnitJob(unitId);
    if (active) return this.summary(active);
    if (unit.status === 'READY') throw ApiError.conflict('Chương đã sẵn sàng.');
    // GENERATING quá 2 lần hạn chót: worker đã chết giữa chừng, cho sinh lại (worker claim cùng mốc).
    const stale = unit.updatedAt.getTime() < Date.now() - 2 * env.AI_JOB_TIMEOUT_MS;
    if (unit.status === 'GENERATING' && !stale) throw ApiError.conflict('Chương đang được sinh.');

    const params = { documentIds: [], language: unit.course.language, difficulty: 'MEDIUM' };
    // Khoá cố định theo lần cập nhật chương: hai POST đồng thời thì lượt sau đụng unique, transaction
    // hạn mức rollback (không trừ hai lần) và trả job của lượt trước.
    let job;
    try {
      job = await this.usage.consume(userId, 'UNITS_GENERATED', (tx) =>
        this.jobs.create(
          {
            courseId: unit.courseId,
            requestedById: userId,
            type: 'GENERATE_UNIT',
            unitId,
            idempotencyKey: `unit:${unitId}:${unit.updatedAt.getTime()}`,
            params: { ...params, unitId },
            queuedAt: new Date(),
          },
          tx,
        ),
      );
    } catch (err) {
      const winner =
        (err as { code?: string }).code === 'P2002' && (await this.jobs.findActiveUnitJob(unitId));
      if (winner) return this.summary(winner);
      throw err;
    }
    await this.queue.lessonGenerate.add(
      'GENERATE_UNIT',
      { aiJobId: job.id, courseId: unit.courseId, userId, params, unitId },
      { jobId: `gen-${job.id}`, attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
    );
    return this.summary(job);
  }

  /**
   * Người học mở một bài: chương ngay sau còn PENDING thì sinh ngầm trước để học tới nơi là có bài.
   * Không trừ hạn mức, không push (`background`). Cùng khoá idempotency với `generateUnit`, nên bấm
   * tay "Tạo chương này" cùng lúc không tạo job thứ hai. Chương FAILED để người dùng tự bấm lại.
   */
  async prefetchNextUnit(unitId: string): Promise<void> {
    const next = await this.jobs.findNextUnit(unitId);
    if (!next || next.status !== 'PENDING') return;
    if (await this.jobs.findActiveUnitJob(next.id)) return;
    const params = {
      documentIds: [],
      language: next.course.language,
      difficulty: 'MEDIUM',
      unitId: next.id,
      background: true,
    };
    let job;
    try {
      job = await this.jobs.create({
        courseId: next.courseId,
        requestedById: next.course.ownerId,
        type: 'GENERATE_UNIT',
        unitId: next.id,
        idempotencyKey: `unit:${next.id}:${next.updatedAt.getTime()}`,
        params,
        queuedAt: new Date(),
      });
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') return;
      throw err;
    }
    await this.queue.lessonGenerate.add(
      'GENERATE_UNIT',
      {
        aiJobId: job.id,
        courseId: next.courseId,
        userId: next.course.ownerId,
        params,
        unitId: next.id,
      },
      { jobId: `gen-${job.id}`, attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
    );
  }

  /**
   * Tạo job sinh Thẻ nháp từ một bài học hoặc một tài liệu đã trích xuất của khóa học. Cùng khuôn với
   * `generateLessons`: kiểm chủ sở hữu, từ chối ngay khi nguồn không dùng được (không trừ hạn mức cho
   * job chắc chắn hỏng), chống nộp trùng, trừ hạn mức cùng transaction rồi mới đẩy vào hàng đợi.
   */
  async generateFlashcards(userId: string, courseId: string, input: GenerateFlashcardsInput) {
    // Thành viên được sinh bộ thẻ của riêng mình từ bài học (chia sẻ khoá học); tài liệu vẫn chỉ của chủ.
    const course = await this.courses.findReadable(courseId, userId);
    if (!course) throw ApiError.notFound('Không tìm thấy khóa học.');

    if (input.lessonId) {
      if (!(await this.jobs.lessonInCourse(input.lessonId, courseId)))
        throw ApiError.notFound('Không tìm thấy bài học trong khóa học này.');
    } else {
      const ids = [input.documentId!];
      if ((await this.documents.countOwnedInCourse(userId, courseId, ids)) !== 1)
        throw ApiError.notFound('Không tìm thấy tài liệu trong khóa học này.');
      if (!(await this.documents.countExtractedInCourse(userId, courseId, ids)))
        throw ApiError.conflict('Tài liệu này chưa sẵn sàng để sinh thẻ.');
    }

    const params = {
      lessonId: input.lessonId ?? null,
      documentId: input.documentId ?? null,
      count: input.count,
      language: course.language,
    };
    const existing = await this.jobs.findPendingGenerate(
      courseId,
      userId,
      params,
      undefined,
      'GENERATE_FLASHCARDS',
    );
    if (existing) return this.summary(existing);

    const { job, fresh } = await this.createOnce(
      userId,
      courseId,
      params,
      'GENERATE_FLASHCARDS',
      (tx) =>
        this.jobs.create(
          {
            courseId,
            requestedById: userId,
            type: 'GENERATE_FLASHCARDS',
            documentId: input.documentId ?? null,
            idempotencyKey: `flash:${courseId}:${JSON.stringify(params)}:${Date.now()}`,
            params,
            queuedAt: new Date(),
          },
          tx,
        ),
    );

    if (!fresh) return this.summary(job);
    await this.queue.flashcardGenerate.add(
      'GENERATE_FLASHCARDS',
      { aiJobId: job.id, courseId, userId, params },
      { jobId: `flash-${job.id}`, attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
    );
    return this.summary(job);
  }

  /**
   * Tạo job và trừ hạn mức trong một transaction, khoá theo (loại, khoá, người dùng) rồi kiểm lại job
   * đang chạy cùng tham số. Bước kiểm ngoài transaction không chặn được hai POST đồng thời: lượt sau
   * trả job của lượt trước, rollback nên không trừ hạn mức hai lần.
   */
  private async createOnce(
    userId: string,
    courseId: string,
    params: Record<string, unknown>,
    type: 'GENERATE_LESSONS' | 'GENERATE_FLASHCARDS',
    create: (tx: Prisma.TransactionClient) => Promise<AIJob>,
  ): Promise<{ job: AIJob; fresh: boolean }> {
    try {
      const job = await this.usage.consume(userId, 'AI_JOBS_RUN', async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`ai:${type}:${courseId}:${userId}`}))`;
        const dup = await this.jobs.findPendingGenerate(courseId, userId, params, tx, type);
        if (dup) throw new PendingJob(dup);
        return create(tx);
      });
      return { job, fresh: true };
    } catch (e) {
      if (e instanceof PendingJob) return { job: e.job, fresh: false };
      throw e;
    }
  }

  async getJob(userId: string, jobId: string) {
    const job = await this.jobs.findOwned(jobId, userId);
    if (!job) throw ApiError.notFound('Không tìm thấy job.');
    return this.detail(job);
  }

  /**
   * Huỷ job đang QUEUED/RUNNING. Đặt status=CANCELLED nguyên tử (chỉ khi còn ở 2 trạng thái đó) rồi
   * để worker tự dừng ở điểm kiểm tra gần nhất (`assertNotCancelled`/`isCancelled` trong processor) —
   * không giết tiến trình worker giữa chừng, tránh ghi dở dữ liệu.
   */
  async cancelJob(userId: string, jobId: string) {
    // Một câu UPDATE có điều kiện thay cho find → update → findUniqueOrThrow (3 lượt).
    // Lọc `requestedById` ngay trong `where` nên vẫn chống IDOR ở tầng truy vấn.
    const cancelled = await this.jobs.cancelIfQueuedOrRunning(jobId, userId);

    if (!cancelled) {
      // Không huỷ được: phân biệt "không tồn tại/không phải của bạn" với "sai trạng thái".
      const exists = await this.jobs.existsOwned(jobId, userId);
      if (!exists) throw ApiError.notFound('Không tìm thấy job.');
      throw ApiError.conflict('Chỉ có thể huỷ job đang xếp hàng hoặc đang chạy.');
    }

    // Nếu worker chưa kịp nhận job (vẫn còn nguyên trong BullMQ), gỡ luôn khỏi hàng đợi —
    // best-effort: nếu job đã bắt đầu chạy thì gỡ sẽ không có gì để gỡ, không sao.
    try {
      const bullJob = await this.queue.lessonGenerate.getJob(`gen-${jobId}`);
      if (bullJob) await bullJob.remove();
    } catch {
      // Job không còn trong queue (đã chạy/xong) — bỏ qua.
    }

    return this.summary(cancelled);
  }

  async listJobs(userId: string, courseId?: string) {
    const jobs = await this.jobs.listOwned(userId, courseId);
    return { jobs: await Promise.all(jobs.map((j) => this.summary(j))) };
  }

  async summary(job: JobLike) {
    return {
      id: job.id,
      courseId: job.courseId,
      documentId: job.documentId,
      type: job.type,
      status: job.status,
      progress: job.progress,
      progressLabel: job.progressLabel,
      error: job.error as { code: string; message: string; detail: unknown } | null,
      queuedAt: job.queuedAt.toISOString(),
      startedAt: job.startedAt?.toISOString() ?? null,
      finishedAt: job.finishedAt?.toISOString() ?? null,
    };
  }

  private async detail(job: JobLike) {
    const runs = await this.runs.listForJob(job.id);
    return {
      ...(await this.summary(job)),
      attempt: job.attempt,
      inputParams: (job.inputParams ?? {}) as Record<string, unknown>,
      runs: runs.map((r) => ({
        id: r.id,
        step: r.step,
        model: r.model,
        inputTokens: r.inputTokens,
        outputTokens: r.outputTokens,
        latencyMs: r.latencyMs,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }
}
