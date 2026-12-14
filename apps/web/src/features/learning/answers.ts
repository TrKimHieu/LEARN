import type { ExerciseRead, SubmitExerciseInput } from '@learn/contracts';

type Question = ExerciseRead['questions'][number];

type Answer = SubmitExerciseInput['answers'][number];

/** Câu tự luận xóa hết chữ vẫn còn trong state; API từ chối chuỗi rỗng nên phải lọc trước khi nộp. */
export function answeredOnly(answers: Record<string, Answer>): Answer[] {
  return Object.values(answers).filter((a) =>
    a.type === 'MATCHING' ? a.pairs.length > 0 : !('text' in a) || a.text.trim() !== '',
  );
}

/**
 * Đáp án đúng chỉ đến sau khi người học đã trả lời: trong `SubmissionResult` khi nộp bài, hoặc
 * trong `CheckResult` khi kiểm tra từng câu `[SPEC]`. Đề bài không bao giờ kèm đáp án.
 *
 * Kiểu trả về từ API là `unknown`, hình dạng thực tế do `exercises.service.ts` quyết
 * định: `{ optionId?, value?, acceptable? }`. Bóc tách phòng thủ để một hình dạng lạ chỉ
 * làm mất phần gợi ý, không làm hỏng cả màn kết quả.
 */
export function describeCorrectAnswer(question: Question, correctAnswer: unknown): string | null {
  if (correctAnswer === null || typeof correctAnswer !== 'object') return null;
  const c = correctAnswer as {
    optionId?: unknown;
    value?: unknown;
    acceptable?: unknown;
    pairs?: unknown;
    order?: unknown;
  };
  if (Array.isArray(c.pairs))
    return (
      (c.pairs as { left: string; right: string }[])
        .map((p) => `${p.left} → ${p.right}`)
        .join(' · ') || null
    );
  if (Array.isArray(c.order))
    return (c.order as string[]).map((s, i) => `${i + 1}. ${s}`).join(' · ') || null;

  if (question.type === 'MULTIPLE_CHOICE' && typeof c.optionId === 'string') {
    const opt = question.options.find((o) => o.id === c.optionId);
    return opt ? `${opt.label}. ${opt.content}` : null;
  }
  if (question.type === 'TRUE_FALSE' && typeof c.value === 'boolean') {
    return c.value ? 'Đúng' : 'Sai';
  }
  if (Array.isArray(c.acceptable)) {
    const list = c.acceptable.filter((x): x is string => typeof x === 'string');
    return list.length > 0 ? list.join(' · ') : null;
  }
  return null;
}
