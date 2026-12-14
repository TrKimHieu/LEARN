import { z } from 'zod';
import { checkResultSchema, questionAnswerSchema, questionReadSchema } from './exercise';

/** Kho lỗi sai (spec §4 3.1): câu chưa khép, ưu tiên sai nhiều và sai gần đây. */
export const mistakesQuerySchema = z.object({ courseId: z.string().uuid().optional() });

export const mistakeItemSchema = z.object({
  question: questionReadSchema,
  /** Bài tập chứa câu — dùng để kiểm/nộp lại theo luồng bài tập. */
  exerciseId: z.string(),
  lessonId: z.string(),
  lessonTitle: z.string(),
  courseId: z.string(),
  courseTitle: z.string(),
  wrongCount: z.number().int(),
  correctStreak: z.number().int(),
  lastWrongAt: z.string(),
});

export const mistakesResponseSchema = z.object({ items: z.array(mistakeItemSchema) });

export const practiceMistakeSchema = z.object({ answer: questionAnswerSchema }).strict();

export const practiceMistakeResultSchema = checkResultSchema.extend({
  /** Câu đã khép lại (đúng 2 lần liên tiếp) sau lượt này. */
  resolved: z.boolean(),
  correctStreak: z.number().int(),
});

export type MistakeItem = z.infer<typeof mistakeItemSchema>;
export type MistakesResponse = z.infer<typeof mistakesResponseSchema>;
export type PracticeMistakeInput = z.infer<typeof practiceMistakeSchema>;
export type PracticeMistakeResult = z.infer<typeof practiceMistakeResultSchema>;
