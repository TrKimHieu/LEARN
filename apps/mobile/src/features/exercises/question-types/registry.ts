import type { QuestionType } from '../answers';
import { matching } from './matching';
import { multipleChoice } from './multiple-choice';
import { ordering } from './ordering';
import { fillBlank, shortAnswer } from './text-answer';
import { trueFalse } from './true-false';
import type { QuestionTypeModule } from './types';
import { unknownType } from './unknown';

/**
 * Dạng câu hỏi → component. Thêm dạng mới: tạo một file trong thư mục này rồi đăng ký ở đây.
 * `Record` buộc mọi giá trị của `questionTypeSchema` đều có mục — contract thêm dạng mới mà quên
 * đăng ký thì `npm run typecheck` báo lỗi.
 */
export const questionTypes: Record<QuestionType, QuestionTypeModule> = {
  MULTIPLE_CHOICE: multipleChoice,
  TRUE_FALSE: trueFalse,
  SHORT_ANSWER: shortAnswer,
  FILL_BLANK: fillBlank,
  MATCHING: matching,
  ORDERING: ordering,
};

/** Dạng câu mà bản app này chưa biết (server mới hơn app): hiện lời nhắc thay vì crash. */
export function questionTypeOf(type: string): QuestionTypeModule {
  return (questionTypes as Record<string, QuestionTypeModule | undefined>)[type] ?? unknownType;
}
