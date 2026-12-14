import type { SubmitExerciseInput } from '@learn/contracts';

type Answer = SubmitExerciseInput['answers'][number];

/** Câu tự luận xóa hết chữ vẫn còn trong state; API từ chối chuỗi rỗng nên phải lọc trước khi nộp. */
export function answeredOnly(answers: Record<string, Answer>): Answer[] {
  return Object.values(answers).filter((a) =>
    a.type === 'MATCHING' ? a.pairs.length > 0 : !('text' in a) || a.text.trim() !== '',
  );
}
