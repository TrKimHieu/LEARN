import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Queue } from 'bullmq';
import { z } from 'zod';
import { prisma, newId, Prisma } from '@learn/db';
import {
  outlinePrompt,
  outlineCoverage,
  coverageFeedback,
  batchOutlineChunks,
  unitOutlineErrors,
  MAX_UNITS,
  OUTLINE_PROMPT_VERSION,
  OUTLINE_PREVIEW_CHARS,
  OUTLINE_MAX_UNCOVERED_RATIO,
  UnitOutlineOutput,
  OutlineNodeOutput,
  lessonPrompt,
  LESSON_PROMPT_VERSION,
  validateLessonOutput,
  extractJson,
  type LlmProvider,
  type UnitOutlineOutputT,
  type UnitOutputT,
  type OutlineNodeOutputT,
  type LessonOutputT,
} from '@learn/ai';
import { RedisPublisher } from '../common/redis';
import { createLlmProvider, estimateCostUsd } from '../common/llm';
import { env } from '../environment';
import { commitGeneration } from './commit-generation';
import { JobCancelledError, JobError } from './job-errors';
import { notifyAiJobFinished } from '../common/notify';
import { BACKGROUND_UNITS, chunksNotYetCovered, unitRowsFromOutline } from './unit-plan';

export interface LessonGenerateJobData {
  aiJobId: string;
  courseId: string;
  userId: string;
  params: { documentIds: string[]; language: 'vi' | 'en'; difficulty: 'EASY' | 'MEDIUM' | 'HARD' };
  /** Có = job GENERATE_UNIT sinh đúng chương này từ `Unit.plan`; không = outline + chương đầu. */
  unitId?: string;
}

/** Ký tự preview tối đa mỗi lượt gọi outline; tài liệu dài hơn chia batch (spec E1). */
const OUTLINE_BATCH_CHARS = 60_000;

let unitQueue: Queue | null = null;
export async function closeLessonQueue(): Promise<void> {
  await unitQueue?.close();
  unitQueue = null;
}

/** Trạng thái chạy chung của một job: chi phí cộng dồn và chương đang GENERATING (để trả về FAILED khi lỗi). */
interface RunCtx {
  costUsd: number;
  unitId?: string;
}

@Injectable()
export class LessonGenerateProcessor {
  private readonly logger = new Logger(LessonGenerateProcessor.name);
  private readonly llm: LlmProvider = createLlmProvider();

  constructor(private readonly redis: RedisPublisher) {}

  async process(data: LessonGenerateJobData): Promise<void> {
    const { aiJobId } = data;
    const job = await prisma.aIJob.findUnique({ where: { id: aiJobId } });
    if (!job) {
      this.logger.warn(`AIJob ${aiJobId} không tồn tại — bỏ qua.`);
      return;
    }
    if (job.status !== 'QUEUED') {
      this.logger.log(`AIJob ${aiJobId} status=${job.status}, bỏ qua (idempotent).`);
      return;
    }
    const claimed = await prisma.aIJob.updateMany({
      where: { id: aiJobId, status: 'QUEUED' },
      data: { status: 'RUNNING', startedAt: new Date(), attempt: { increment: 1 } },
    });
    if (claimed.count === 0) return; // worker khác đã nhận

    const deadline = Date.now() + env.AI_JOB_TIMEOUT_MS;
    const ctx: RunCtx = { costUsd: 0 };
    try {
      await this.publish(aiJobId, {
        status: 'RUNNING',
        progress: 5,
        label: 'Đang chuẩn bị dữ liệu',
      });
      await this.assertNotCancelled(aiJobId);
      if (data.unitId) await this.runUnit(data, data.unitId, ctx, deadline);
      else await this.runCourse(data, ctx, deadline);
    } catch (err) {
      // Chương đang sinh dở trả về FAILED để sinh lại được (POST /units/:id/generate).
      if (ctx.unitId)
        await prisma.unit.updateMany({
          where: { id: ctx.unitId, status: 'GENERATING' },
          data: { status: 'FAILED' },
        });
      await this.fail(aiJobId, err);
    }
  }

  /** Pha 1: outline theo chương → lưu chương/khái niệm → sinh chương đầu → xếp hàng 2 chương nền. */
  private async runCourse(data: LessonGenerateJobData, ctx: RunCtx, deadline: number) {
    const { aiJobId, courseId, params } = data;
    const course = await prisma.course.findUniqueOrThrow({ where: { id: courseId } });
    let chunks = await prisma.documentChunk.findMany({
      where: {
        document: {
          courseId,
          status: 'EXTRACTED',
          ...(params.documentIds.length ? { id: { in: params.documentIds } } : {}),
        },
      },
      orderBy: [{ documentId: 'asc' }, { index: 'asc' }],
    });
    if (!params.documentIds.length && chunks.length) {
      const existing = await prisma.unit.findMany({
        where: { courseId },
        select: { sourceChunkIds: true },
      });
      chunks = chunksNotYetCovered(
        chunks,
        existing.map((u) => u.sourceChunkIds),
      );
      if (chunks.length === 0)
        throw new JobError(
          'NO_EXTRACTED_CONTENT',
          'Mọi tài liệu trong khoá đã có bài học. Thêm tài liệu mới để sinh thêm bài.',
        );
    }
    if (chunks.length === 0) {
      throw new JobError(
        'NO_EXTRACTED_CONTENT',
        'Chưa có tài liệu nào trích xuất xong trong khóa học này để sinh bài học.',
      );
    }
    const language = params.language ?? (course.language as 'vi' | 'en');

    // ── Pha 1: outline theo chương; tài liệu dài chia batch theo heading cấp 1 ──
    await this.publish(aiJobId, { status: 'RUNNING', progress: 10, label: 'Đang lập dàn ý' });
    const previews = chunks.map((c) => ({
      id: c.id,
      headingPath: c.headingPath ?? '',
      preview: c.content.slice(0, OUTLINE_PREVIEW_CHARS),
    }));
    const batches = batchOutlineChunks(previews, OUTLINE_BATCH_CHARS);
    const maxUnits = Math.max(1, Math.floor(MAX_UNITS / batches.length));
    const units: UnitOutputT[] = [];
    let courseTitle = course.title;
    for (const batch of batches) {
      const o = await this.generateOutline(
        aiJobId,
        { language, chunks: batch, maxUnits },
        ctx,
        deadline,
      );
      if (units.length === 0) courseTitle = o.courseTitle;
      units.push(...o.units);
      await this.assertNotCancelled(aiJobId);
    }
    const outline: UnitOutlineOutputT = {
      courseTitle,
      language,
      units: units.slice(0, MAX_UNITS),
    };

    // Chương nối tiếp chương đã có (sinh lại khoá học không đè chương cũ).
    const { _max } = await prisma.unit.aggregate({
      where: { courseId },
      _max: { orderIndex: true },
    });
    const planned = unitRowsFromOutline(courseId, outline, (_max.orderIndex ?? -1) + 1);
    const first = planned.units[0]!;
    first.status = 'GENERATING';
    await prisma.$transaction([
      prisma.unit.createMany({ data: planned.units }),
      prisma.concept.createMany({ data: planned.concepts, skipDuplicates: true }),
    ]);
    ctx.unitId = first.id;

    // ── Pha 2 cho chương đầu, ngay trong job này: người dùng học được sớm nhất ──
    await this.generateAndCommit(
      aiJobId,
      {
        courseId,
        courseTitle: course.title,
        language,
        difficulty: params.difficulty,
        nodes: outline.units[0]!.nodes,
        chunks,
        label: 'Chương 1',
      },
      ctx,
      deadline,
    );

    const next = planned.units.slice(1, 1 + BACKGROUND_UNITS).map((u) => u.id as string);
    try {
      await this.enqueueUnits(data, next);
    } catch (err) {
      // Khoá học đã có chương 1; chương nền lỗi xếp hàng vẫn PENDING, sinh theo yêu cầu được.
      this.logger.warn(`AIJob ${aiJobId}: không xếp hàng được chương nền: ${String(err)}`);
    }
  }

  /** Pha 2 cho một chương: sinh bài theo `Unit.plan`. Chương không còn PENDING/FAILED thì bỏ qua. */
  private async runUnit(
    data: LessonGenerateJobData,
    unitId: string,
    ctx: RunCtx,
    deadline: number,
  ) {
    const { aiJobId, courseId, params } = data;
    const claimed = await prisma.unit.updateMany({
      where: {
        id: unitId,
        courseId,
        OR: [
          { status: { in: ['PENDING', 'FAILED'] } },
          // Kẹt GENERATING quá 2 lần hạn chót: job trước đã chết, nhận lại (API dùng cùng mốc).
          {
            status: 'GENERATING',
            updatedAt: { lt: new Date(Date.now() - 2 * env.AI_JOB_TIMEOUT_MS) },
          },
        ],
      },
      data: { status: 'GENERATING' },
    });
    if (claimed.count === 0) {
      await prisma.aIJob.updateMany({
        where: { id: aiJobId, status: 'RUNNING' },
        data: {
          status: 'SUCCEEDED',
          progress: 100,
          progressLabel: 'Hoàn tất',
          finishedAt: new Date(),
        },
      });
      await this.redis.publishJobEvent(aiJobId, {
        status: 'SUCCEEDED',
        progress: 100,
        label: 'Hoàn tất',
      });
      this.logger.log(`AIJob ${aiJobId}: chương ${unitId} không còn chờ sinh — bỏ qua.`);
      return;
    }
    ctx.unitId = unitId;
    const unit = await prisma.unit.findUniqueOrThrow({ where: { id: unitId } });
    const plan = z.array(OutlineNodeOutput).min(1).safeParse(unit.plan);
    if (!plan.success) throw new JobError('UNIT_PLAN_MISSING', 'Chương không có kế hoạch bài học.');
    const course = await prisma.course.findUniqueOrThrow({ where: { id: courseId } });
    const chunks = await prisma.documentChunk.findMany({
      where: { id: { in: unit.sourceChunkIds } },
      orderBy: [{ documentId: 'asc' }, { index: 'asc' }],
    });
    if (chunks.length === 0) {
      throw new JobError('NO_EXTRACTED_CONTENT', 'Tài liệu gốc của chương không còn.');
    }
    await this.generateAndCommit(
      aiJobId,
      {
        courseId,
        courseTitle: course.title,
        language: params.language ?? (course.language as 'vi' | 'en'),
        difficulty: params.difficulty,
        nodes: plan.data,
        chunks,
        label: `Chương ${unit.orderIndex + 1}`,
      },
      ctx,
      deadline,
    );
  }

  /** Tạo AIJob GENERATE_UNIT cho các chương nền rồi đẩy vào cùng hàng đợi. Không trừ hạn mức. */
  private async enqueueUnits(data: LessonGenerateJobData, unitIds: string[]) {
    for (const unitId of unitIds) {
      const id = newId();
      await prisma.aIJob.create({
        data: {
          id,
          courseId: data.courseId,
          requestedById: data.userId,
          type: 'GENERATE_UNIT',
          unitId,
          idempotencyKey: `unit-bg-${unitId}`,
          inputParams: { ...data.params, unitId, background: true },
        },
      });
      unitQueue ??= new Queue('lesson-generate', { connection: { url: env.REDIS_URL } });
      await unitQueue.add(
        'GENERATE_UNIT',
        { ...data, aiJobId: id, unitId },
        { jobId: `gen-${id}`, attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
      );
    }
  }

  /** Sinh bài cho các node của một chương (song song có giới hạn) rồi commit cùng trạng thái job. */
  private async generateAndCommit(
    aiJobId: string,
    input: {
      courseId: string;
      courseTitle: string;
      language: 'vi' | 'en';
      difficulty: 'EASY' | 'MEDIUM' | 'HARD';
      nodes: OutlineNodeOutputT[];
      chunks: Array<{ id: string; content: string }>;
      label: string;
    },
    ctx: RunCtx,
    deadline: number,
  ) {
    const { courseId, nodes } = input;
    const chunkContentById = new Map(input.chunks.map((c) => [c.id, c.content]));
    const availableChunkIds = input.chunks.map((c) => c.id);
    const existingLessonTitles = (
      await prisma.lesson.findMany({
        where: { courseId, deletedAt: null },
        select: { title: true },
      })
    ).map((l) => l.title.trim().toLowerCase());

    // Kết quả ghi theo CHỈ SỐ của node trong outline, không `push` theo thứ tự hoàn thành.
    // Các lượt gọi chạy song song nên thứ tự về đích là ngẫu nhiên; `push` làm `orderIndex`
    // của bài học phụ thuộc bài nào LLM trả lời nhanh hơn, tức trình tự sư phạm của outline
    // bị xáo mỗi lần chạy.
    type NodeResult =
      | { ok: true; lesson: LessonOutputT; confidence: 'HIGH' | 'LOW' }
      | { ok: false; node: OutlineNodeOutputT; errors: string[] };
    const slots: Array<NodeResult | undefined> = new Array(nodes.length);
    const titlesSoFar = [...existingLessonTitles];

    let completed = 0;
    let cancelled = false;
    await mapLimit(nodes, env.AI_MAX_CONCURRENT_CALLS, async (node, nodeIndex) => {
      if (cancelled) return;
      if (await this.isCancelled(aiJobId)) {
        cancelled = true;
        return;
      }
      if (Date.now() > deadline) {
        slots[nodeIndex] = { ok: false, node, errors: ['Hết thời gian job (timeout).'] };
        return;
      }
      if (ctx.costUsd >= env.AI_JOB_MAX_COST_USD) {
        slots[nodeIndex] = {
          ok: false,
          node,
          errors: ['Vượt trần chi phí job (AI_JOB_MAX_COST_USD).'],
        };
        return;
      }
      const nodeChunks = node.chunkIds
        .filter((id) => chunkContentById.has(id))
        .map((id) => ({ id, content: chunkContentById.get(id) as string }));
      const outcome = await this.generateLesson(
        aiJobId,
        {
          language: input.language,
          courseTitle: input.courseTitle,
          nodeTitle: node.title,
          nodeDescription: node.description,
          chunks: nodeChunks,
          difficulty: input.difficulty,
        },
        { availableChunkIds, chunkContentById, existingLessonTitles: titlesSoFar },
        (cost) => (ctx.costUsd += cost),
      );
      if (outcome.ok) {
        titlesSoFar.push(outcome.lesson.title.trim().toLowerCase());
        slots[nodeIndex] = { ok: true, lesson: outcome.lesson, confidence: outcome.confidence };
      } else {
        slots[nodeIndex] = { ok: false, node, errors: outcome.errors };
      }
      completed += 1;
      await this.publish(aiJobId, {
        status: 'RUNNING',
        progress: 20 + Math.round((completed / nodes.length) * 70),
        label: `${input.label}: đã sinh ${completed}/${nodes.length} bài`,
      });
    });

    if (cancelled) {
      throw new JobCancelledError();
    }

    const results = slots.filter((r): r is NodeResult => r !== undefined);
    const succeeded = results.filter(
      (r): r is { ok: true; lesson: LessonOutputT; confidence: 'HIGH' | 'LOW' } => r.ok,
    );
    const failed = results.filter(
      (r): r is { ok: false; node: OutlineNodeOutputT; errors: string[] } => !r.ok,
    );

    if (succeeded.length === 0) {
      throw new JobError('ALL_LESSONS_FAILED', 'Không sinh được bài học nào hợp lệ.', {
        failures: failed.map((f) => ({ node: f.node.title, errors: f.errors })),
      });
    }

    // ── Ghi DB trong một transaction — HANDBOOK §8.3/§8.4 ──
    //
    // Trước đây khối này `create()` từng dòng một trong bốn vòng lặp lồng nhau. Một lượt
    // sinh 10 bài học × 2 bài tập × 5 câu hỏi × 4 phương án = 10 + 20 + 100 + 400 ≈ **530
    // round-trip tuần tự** giữ khoá và một kết nối trong suốt thời gian đó. Transaction
    // tương tác của Prisma mặc định hết hạn sau 5 giây, nên lượt sinh lớn sẽ P2028 và mất
    // sạch kết quả — sau khi đã trả tiền cho toàn bộ lời gọi LLM.
    //
    // Nay: dựng toàn bộ dòng trong bộ nhớ trước (id sinh sẵn nên biết khoá ngoại mà không
    // cần INSERT … RETURNING), rồi 4 lệnh `createMany` theo đúng thứ tự phụ thuộc.
    // E4: câu đã có trong khoá (chương khác, lần sinh trước) thì bỏ.
    const candidateHashes = succeeded.flatMap((r) =>
      r.lesson.exercises.flatMap((e) => e.questions.map(questionContentHash)),
    );
    const existingHashes = new Set(
      (
        await prisma.question.findMany({
          where: {
            contentHash: { in: candidateHashes },
            exercise: { lesson: { courseId, deletedAt: null } },
          },
          select: { contentHash: true },
        })
      ).map((q) => q.contentHash as string),
    );
    const rows = buildLessonRows(succeeded, {
      courseId,
      aiJobId,
      startIndex: await nextOrderIndex(courseId),
      existingHashes,
    });

    const lessonIds = rows.lessons.map((l) => l.id);

    const partialFailures =
      failed.length > 0 ? failed.map((f) => ({ node: f.node.title, errors: f.errors })) : undefined;

    const committed = await commitGeneration(
      aiJobId,
      rows,
      ctx.unitId!,
      partialFailures
        ? {
            code: 'PARTIAL_FAILURES',
            message: 'Some lessons could not be generated.',
            detail: { partialFailures },
          }
        : undefined,
    );
    if (!committed) throw new JobCancelledError();
    await this.publish(aiJobId, {
      status: 'SUCCEEDED',
      progress: 100,
      label: 'Hoàn tất',
      lessonIds,
      lessonCount: lessonIds.length,
    });
    this.logger.log(
      `AIJob ${aiJobId} SUCCEEDED — ${input.label}: ${lessonIds.length} lesson, ${failed.length} lỗi.`,
    );
  }

  private async generateOutline(
    aiJobId: string,
    input: {
      language: 'vi' | 'en';
      chunks: Array<{ id: string; headingPath: string; preview: string }>;
      maxUnits: number;
    },
    ctx: RunCtx,
    deadline: number,
  ): Promise<UnitOutlineOutputT> {
    const available = new Set(input.chunks.map((c) => c.id));
    let previousError: string | undefined;
    for (let attempt = 1; attempt <= 3; attempt++) {
      if (Date.now() > deadline) throw new JobError('AI_GENERATION_TIMEOUT', 'Hết thời gian job.');
      const prompt = outlinePrompt({ ...input, previousError });
      const res = await this.callLlm(prompt);
      const cost = estimateCostUsd(res.model, res.inputTokens, res.outputTokens);
      ctx.costUsd += cost;
      await this.recordRun(
        aiJobId,
        'outline',
        res.model,
        OUTLINE_PROMPT_VERSION,
        res,
        cost,
        attempt,
      );

      let raw: unknown;
      try {
        raw = extractJson(res.text);
      } catch (e) {
        previousError = e instanceof Error ? e.message : 'Output không phải JSON hợp lệ.';
        if (attempt >= 3) throw new JobError('OUTLINE_SCHEMA_INVALID', previousError);
        continue;
      }
      const parsed = UnitOutlineOutput.safeParse(raw);
      if (parsed.success) {
        // Hợp lệ về schema nhưng sai chunk/trích dẫn hoặc bỏ sót nhiều mục thì lập lại, kèm lỗi.
        // Hết lượt thì vẫn nhận: một khoá học thiếu vài mục tốt hơn job thất bại; chunk lạ bị
        // lọc khi sinh bài.
        if (attempt >= 3) return parsed.data;
        const errors = unitOutlineErrors(parsed.data, available);
        const coverage = outlineCoverage(
          { nodes: parsed.data.units.flatMap((u) => u.nodes) },
          input.chunks,
        );
        if (errors.length === 0 && coverage.ratio <= OUTLINE_MAX_UNCOVERED_RATIO)
          return parsed.data;
        previousError = [
          ...errors.slice(0, 10),
          ...(coverage.ratio > OUTLINE_MAX_UNCOVERED_RATIO ? [coverageFeedback(coverage)] : []),
        ].join('; ');
        this.logger.warn(`AIJob ${aiJobId} outline lần ${attempt}: ${previousError}`);
        continue;
      }
      previousError = parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ');
      if (attempt >= 3) throw new JobError('OUTLINE_SCHEMA_INVALID', previousError);
    }
    throw new JobError(
      'OUTLINE_SCHEMA_INVALID',
      previousError ?? 'Không sinh được outline hợp lệ.',
    );
  }

  private async generateLesson(
    aiJobId: string,
    ctx: {
      language: 'vi' | 'en';
      courseTitle: string;
      nodeTitle: string;
      nodeDescription: string;
      chunks: Array<{ id: string; content: string }>;
      difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
    },
    validateCtx: {
      availableChunkIds: string[];
      chunkContentById: Map<string, string>;
      existingLessonTitles: string[];
    },
    addCost: (n: number) => void,
  ): Promise<
    | { ok: true; lesson: LessonOutputT; confidence: 'HIGH' | 'LOW' }
    | { ok: false; errors: string[] }
  > {
    let previousError: string | undefined;
    const MAX_SCHEMA_RETRY = 2;
    const MAX_RULE_RETRY = 1;
    let schemaAttempts = 0;
    let ruleAttempts = 0;

    for (let attempt = 1; attempt <= MAX_SCHEMA_RETRY + MAX_RULE_RETRY + 1; attempt++) {
      const prompt = lessonPrompt({ ...ctx, previousError });
      const res = await this.callLlm(prompt);
      const cost = estimateCostUsd(res.model, res.inputTokens, res.outputTokens);
      addCost(cost);

      let raw: unknown;
      try {
        raw = extractJson(res.text);
      } catch (e) {
        await this.recordRun(
          aiJobId,
          `lesson:${ctx.nodeTitle}`,
          res.model,
          LESSON_PROMPT_VERSION,
          res,
          cost,
          attempt,
        );
        previousError = e instanceof Error ? e.message : 'Output không phải JSON hợp lệ.';
        schemaAttempts += 1;
        if (schemaAttempts > MAX_SCHEMA_RETRY) return { ok: false, errors: [previousError] };
        continue;
      }

      const result = validateLessonOutput(raw, validateCtx);
      await this.recordRun(
        aiJobId,
        `lesson:${ctx.nodeTitle}`,
        res.model,
        LESSON_PROMPT_VERSION,
        res,
        cost,
        attempt,
        result.ok ? { confidence: result.confidence } : { errors: result.errors },
      );

      if (result.ok) return { ok: true, lesson: result.lesson, confidence: result.confidence };

      previousError = result.errors.join('; ');
      const isSchemaError = result.errors.some((e) => e.includes(':')); // path: message → tầng 1
      if (isSchemaError) {
        schemaAttempts += 1;
        if (schemaAttempts > MAX_SCHEMA_RETRY) return { ok: false, errors: result.errors };
      } else {
        ruleAttempts += 1;
        if (ruleAttempts > MAX_RULE_RETRY) return { ok: false, errors: result.errors };
      }
    }
    return { ok: false, errors: [previousError ?? 'Không sinh được lesson hợp lệ.'] };
  }

  private async callLlm(prompt: string) {
    // Timeout 120s mỗi lần gọi — HANDBOOK §8.5.
    return Promise.race([
      this.llm.generate({ prompt }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('LLM call timeout (120s)')), 120_000),
      ),
    ]);
  }

  private async recordRun(
    aiJobId: string,
    step: string,
    model: string,
    promptVersion: string,
    res: { inputTokens: number; outputTokens: number; latencyMs: number },
    costUsd: number,
    attempt: number,
    validationReport?: unknown,
  ): Promise<void> {
    await prisma.generationRun.create({
      data: {
        id: newId(),
        aiJobId,
        step,
        model,
        promptVersion,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        costUsd: new Prisma.Decimal(costUsd.toFixed(6)),
        latencyMs: res.latencyMs,
        attempt,
        validationReport: (validationReport ?? undefined) as never,
      },
    });
  }

  private async publish(aiJobId: string, event: Record<string, unknown>): Promise<void> {
    await prisma.aIJob.updateMany({
      where: { id: aiJobId, status: { in: ['RUNNING', 'QUEUED'] } },
      data: {
        progress: (event.progress as number) ?? undefined,
        progressLabel: (event.label as string) ?? undefined,
      },
    });
    await this.redis.publishJobEvent(aiJobId, event);
  }

  /** Job bị đánh dấu CANCELLED (bởi admin/chính người dùng) từ nơi khác trong lúc đang chạy? */
  private async isCancelled(aiJobId: string): Promise<boolean> {
    const row = await prisma.aIJob.findUnique({
      where: { id: aiJobId },
      select: { status: true },
    });
    return row?.status === 'CANCELLED';
  }

  private async assertNotCancelled(aiJobId: string): Promise<void> {
    if (await this.isCancelled(aiJobId)) throw new JobCancelledError();
  }

  private async fail(aiJobId: string, err: unknown): Promise<void> {
    if (err instanceof JobCancelledError) {
      // Status đã là CANCELLED (do endpoint huỷ đặt) — chỉ ghi finishedAt + publish sự kiện.
      const cancelled = await prisma.aIJob.updateMany({
        where: { id: aiJobId, status: 'CANCELLED' },
        data: { finishedAt: new Date() },
      });
      if (cancelled.count === 0) return;
      await this.redis.publishJobEvent(aiJobId, {
        status: 'CANCELLED',
        code: 'CANCELLED_BY_USER',
        message: 'Job đã được huỷ.',
      });
      this.logger.log(`AIJob ${aiJobId} CANCELLED theo yêu cầu người dùng.`);
      return;
    }
    const jobErr =
      err instanceof JobError
        ? err
        : new JobError('AI_GENERATION_FAILED', err instanceof Error ? err.message : String(err));
    const failed = await prisma.aIJob.updateMany({
      where: { id: aiJobId, status: 'RUNNING' },
      data: {
        status: 'FAILED',
        finishedAt: new Date(),
        error: {
          code: jobErr.code,
          message: jobErr.message,
          detail: jobErr.detail ?? null,
        } as never,
      },
    });
    if (failed.count === 0) {
      const current = await prisma.aIJob.findUnique({
        where: { id: aiJobId },
        select: { status: true },
      });
      if (current?.status === 'CANCELLED') await this.fail(aiJobId, new JobCancelledError());
      else
        this.logger.warn(
          `AIJob ${aiJobId}: failure event suppressed for terminal state ${current?.status ?? 'missing'}.`,
        );
      return;
    }
    await this.redis.publishJobEvent(aiJobId, {
      status: 'FAILED',
      code: jobErr.code,
      message: jobErr.message,
    });
    await notifyAiJobFinished(aiJobId, 'FAILED');
    this.logger.error(`AIJob ${aiJobId} FAILED [${jobErr.code}]: ${jobErr.message}`);
  }
}

/**
 * Chạy tối đa `limit` promise song song — HANDBOOK §8.3: giới hạn 3 lần gọi cùng lúc.
 * Truyền cả chỉ số để caller ghi kết quả vào đúng ô, không phụ thuộc thứ tự hoàn thành.
 */
async function mapLimit<T>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<void>,
): Promise<void> {
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const i = index++;
      await fn(items[i] as T, i);
    }
  });
  await Promise.all(workers);
}

/**
 * `orderIndex` kế tiếp cho Course.
 *
 * Phải là `MAX(orderIndex) + 1` của các Lesson **chưa xoá**, không phải `count()`:
 * `deleteLesson()` đẩy Lesson đã xoá mềm xuống orderIndex ÂM để không đụng
 * `@@unique([courseId, orderIndex])`, nên `count()` đếm cả chúng và thổi phồng chỉ số —
 * lộ trình bài học hiện ra các khoảng trống.
 */
async function nextOrderIndex(courseId: string): Promise<number> {
  const { _max } = await prisma.lesson.aggregate({
    where: { courseId, deletedAt: null },
    _max: { orderIndex: true },
  });
  return (_max.orderIndex ?? -1) + 1;
}

interface BuiltRows {
  lessons: Prisma.LessonCreateManyInput[];
  exercises: Prisma.ExerciseCreateManyInput[];
  questions: Prisma.QuestionCreateManyInput[];
  options: Prisma.AnswerOptionCreateManyInput[];
}

type QuestionOut = LessonOutputT['exercises'][number]['questions'][number];

/** Hash đề chuẩn hoá + đáp án (E4): cùng câu hỏi dù khác hoa thường/khoảng trắng thì trùng hash. */
export function questionContentHash(q: QuestionOut): string {
  const norm = (x: string) => x.toLowerCase().replace(/\s+/g, ' ').trim();
  return createHash('sha256')
    .update(norm(q.prompt) + '|' + JSON.stringify(correctAnswerOf(q)))
    .digest('hex');
}

/** Xáo Fisher–Yates; mảng ≥2 phần tử không bao giờ giữ nguyên thứ tự (không lộ đáp án). */
function shuffled<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  if (out.length > 1 && out.every((x, i) => x === items[i])) out.push(out.shift() as T);
  return out;
}

/** Phần công khai gửi client cho dạng mới (contracts `questionPayloadSchema`). */
function payloadOf(q: QuestionOut): Prisma.InputJsonValue | undefined {
  switch (q.type) {
    case 'MATCHING':
      return { left: q.pairs.map((p) => p.left), right: shuffled(q.pairs.map((p) => p.right)) };
    case 'ORDERING':
      return { steps: shuffled(q.steps) };
    case 'FILL_BLANK':
      return { bank: shuffled([q.answer, ...q.distractors]) };
    default:
      return undefined;
  }
}

/**
 * Chuyển kết quả LLM đã hợp lệ thành 4 mảng dòng sẵn sàng `createMany`.
 * Hàm thuần — unit-test được mà không cần DB.
 *
 * Câu trùng hash với khoá học (`existingHashes`) hoặc với câu trước trong batch bị bỏ (E4); bài tập
 * hết câu thì bỏ. Riêng bài mà mọi câu đều trùng thì giữ nguyên, để bài nào cũng có bài tập.
 */
export function buildLessonRows(
  succeeded: Array<{ lesson: LessonOutputT; confidence: 'HIGH' | 'LOW' }>,
  ctx: { courseId: string; aiJobId: string; startIndex: number; existingHashes?: Set<string> },
): BuiltRows {
  const rows: BuiltRows = { lessons: [], exercises: [], questions: [], options: [] };
  const seen = new Set(ctx.existingHashes);

  succeeded.forEach(({ lesson, confidence }, i) => {
    const lessonId = newId();
    rows.lessons.push({
      id: lessonId,
      courseId: ctx.courseId,
      aiJobId: ctx.aiJobId,
      orderIndex: ctx.startIndex + i,
      title: lesson.title,
      summary: lesson.summary,
      contentMd: lesson.contentMd,
      estimatedMinutes: lesson.estimatedMinutes,
      sourceChunkIds: lesson.sourceChunkIds,
      confidence,
      status: 'DRAFT',
    });

    const hashed = lesson.exercises.map((ex) =>
      ex.questions.map((q) => ({ q, hash: questionContentHash(q) })),
    );
    const local = new Set(seen);
    const kept = hashed.map((qs) =>
      qs.filter(({ hash }) => (local.has(hash) ? false : (local.add(hash), true))),
    );
    const useKept = kept.some((qs) => qs.length > 0);
    const chosen = useKept ? kept : hashed;
    for (const { hash } of chosen.flat()) seen.add(hash);

    let exerciseIndex = 0;
    lesson.exercises.forEach((ex, ei) => {
      const questions = chosen[ei] ?? [];
      if (questions.length === 0) return;
      const exerciseId = newId();
      rows.exercises.push({
        id: exerciseId,
        lessonId,
        orderIndex: exerciseIndex++,
        title: ex.title,
        instruction: ex.instruction,
        difficulty: ex.difficulty,
      });

      questions.forEach(({ q, hash }, qi) => {
        const questionId = newId();
        rows.questions.push({
          id: questionId,
          exerciseId,
          orderIndex: qi,
          type: q.type,
          prompt: q.prompt,
          explanation: q.explanation,
          correctAnswer: correctAnswerOf(q) as never,
          payload: payloadOf(q),
          contentHash: hash,
          sourceChunkId: q.sourceChunkId,
        });

        if (q.type === 'MULTIPLE_CHOICE') {
          q.options.forEach((o, oi) => {
            rows.options.push({
              id: newId(),
              questionId,
              orderIndex: oi,
              label: String.fromCharCode(65 + oi),
              content: o.content,
              isCorrect: o.isCorrect,
            });
          });
        }
      });
    });
  });

  return rows;
}

/**
 * Khớp đúng field mà `exercises.service.ts#gradeAnswer` đọc: MULTIPLE_CHOICE chấm qua
 * `AnswerOption.isCorrect` (không dùng `correctAnswer`); TRUE_FALSE cần `value`;
 * SHORT_ANSWER/FILL_BLANK cần `acceptable` (mảng đáp án chấp nhận được).
 */
function correctAnswerOf(q: QuestionOut): Record<string, unknown> {
  switch (q.type) {
    case 'MULTIPLE_CHOICE':
      return { correctIndex: q.options.findIndex((o) => o.isCorrect) };
    case 'TRUE_FALSE':
      return { value: q.answer };
    case 'SHORT_ANSWER':
      return { acceptable: [q.modelAnswer] };
    case 'MATCHING':
      return { pairs: q.pairs };
    case 'ORDERING':
      return { order: q.steps };
    default:
      return { acceptable: [q.answer] };
  }
}
