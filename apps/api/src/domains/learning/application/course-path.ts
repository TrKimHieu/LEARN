import { missingParts } from '../../../core/missing-parts';
import { unitMastered } from '../../../core/srs/mastery';
import type {
  CoursePath,
  LessonSummary,
  PathUnit,
  UnitGeneration,
  UnitStatus,
} from '@learn/contracts';

export type PathUnitRow = {
  id: string;
  title: string;
  orderIndex: number;
  status: UnitStatus;
  guidebookMd: string | null;
  updatedAt?: Date;
  /** Job sinh bài mới nhất của chương. */
  job?: {
    status: string;
    progress: number;
    error: unknown;
    queuedAt: Date;
    inputParams?: unknown;
  } | null;
};
type Clock = { now: Date; staleMs: number };
type JobError = { code?: string; message?: string };

/**
 * Trạng thái hiển thị của chương. Chương còn PENDING/FAILED mà job đã xếp hàng thì báo GENERATING
 * (worker chưa nhận nên CSDL chưa đổi). Cùng mốc "quá hạn" với `AiService.generateUnit`.
 */
function generationOf(
  { status, updatedAt, job }: PathUnitRow,
  { now, staleMs }: Clock,
): { status: UnitStatus; generation: UnitGeneration | null } {
  const since = now.getTime() - staleMs;
  const active =
    !!job &&
    (job.status === 'QUEUED' || job.status === 'RUNNING') &&
    job.queuedAt.getTime() >= since;
  const error = (job?.error ?? null) as JobError | null;
  const base = { progress: 0, queued: false, stuck: false, error: null, missing: 0 };
  if (status === 'READY') {
    const missing = missingParts(job).length;
    if (!missing) return { status, generation: null };
    return {
      status,
      generation: active
        ? {
            ...base,
            progress: job.progress,
            queued: job.status === 'QUEUED',
            missing,
            retrying: true,
          }
        : { ...base, progress: 100, missing, retrying: false },
    };
  }
  if (active)
    return {
      status: 'GENERATING',
      generation: { ...base, progress: job.progress, queued: job.status === 'QUEUED' },
    };
  if (status === 'GENERATING') {
    const stuck = !!updatedAt && updatedAt.getTime() < since;
    return { status, generation: { ...base, stuck } };
  }
  if (job?.status !== 'FAILED') return { status, generation: null };
  // AI_GENERATION_FAILED mang thông báo thô của thư viện: không đưa cho người học.
  const readable = error?.code === 'AI_GENERATION_FAILED' ? null : (error?.message ?? null);
  return { status, generation: { ...base, error: readable } };
}
export type PathLessonRow = LessonSummary & { unitId: string | null; orderInUnit: number };

/**
 * Ghép lộ trình chương → bài. Bài chưa gắn chương (tạo trước khi có chương, hoặc chương đã mất)
 * vào chương đầu; khoá có bài mà chưa có chương thì dựng chương ảo `default`.
 */
export function buildCoursePath(
  courseId: string,
  units: PathUnitRow[],
  lessons: PathLessonRow[],
  /** Độ thành thạo lúc đọc theo lessonId; bài vắng mặt = chưa luyện. */
  strengths: ReadonlyMap<string, number> = new Map(),
  clock: Clock = { now: new Date(), staleMs: Infinity },
  /** Chương đã mở rương. */
  openedChests: ReadonlySet<string> = new Set(),
): CoursePath {
  const sorted = [...units].sort((a, b) => a.orderIndex - b.orderIndex);
  if (sorted.length === 0 && lessons.length > 0) {
    sorted.push({
      id: 'default',
      title: 'Chương 1',
      orderIndex: 0,
      status: 'READY',
      guidebookMd: null,
    });
  }
  const known = new Set(sorted.map((u) => u.id));
  const byUnit = new Map<string, PathLessonRow[]>(sorted.map((u) => [u.id, []]));
  for (const l of lessons) {
    const key = l.unitId && known.has(l.unitId) ? l.unitId : sorted[0]!.id;
    byUnit.get(key)!.push(l);
  }
  return {
    courseId,
    units: sorted.map((u): PathUnit => {
      const rows = byUnit
        .get(u.id)!
        .sort((a, b) => a.orderInUnit - b.orderInUnit || a.orderIndex - b.orderIndex);
      const unitLessons = rows.map(({ unitId: _u, orderInUnit: _o, ...summary }) => ({
        ...summary,
        strength: strengths.get(summary.id) ?? null,
      }));
      const { updatedAt: _a, job: _j, ...unit } = u;
      const completedCount = rows.filter((l) => l.progressStatus === 'COMPLETED').length;
      return {
        ...unit,
        ...generationOf(u, clock),
        lessons: unitLessons,
        mastered: unitMastered(unitLessons.map((l) => l.strength)),
        completedCount,
        lessonCount: rows.length,
        chest: chestOf(u, completedCount, rows.length, openedChests),
      };
    }),
  };
}

/** Rương mở được khi xong mọi bài của chương; chương ảo `default` không có rương. */
function chestOf(
  u: PathUnitRow,
  completed: number,
  total: number,
  opened: ReadonlySet<string>,
): PathUnit['chest'] {
  if (u.id === 'default' || u.status !== 'READY' || total === 0) return null;
  if (opened.has(u.id)) return 'OPENED';
  return completed === total ? 'READY' : 'LOCKED';
}
