/** Phần của AIJob cho biết chương còn bài nào tạo hỏng. */
export interface UnitJobLike {
  status: string;
  error?: unknown;
  inputParams?: unknown;
}

/**
 * Tên các bài của chương chưa tạo được, theo job mới nhất: job xong một phần thì đọc trong lỗi của nó;
 * job tạo lại chưa xong (đang chạy, hỏng, huỷ) thì vẫn là những bài nó nhận tạo.
 */
export function missingParts(job: UnitJobLike | null | undefined): string[] {
  const error = job?.error as {
    code?: string;
    detail?: { partialFailures?: { node: string }[] };
  } | null;
  if (error?.code === 'PARTIAL_FAILURES')
    return (error.detail?.partialFailures ?? []).map((f) => f.node);
  if (!job || job.status === 'SUCCEEDED') return [];
  return (job.inputParams as { retryNodes?: string[] } | null)?.retryNodes ?? [];
}
