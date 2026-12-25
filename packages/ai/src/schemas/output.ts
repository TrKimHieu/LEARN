import { z } from 'zod';

/** Hình dạng output bắt buộc của LLM — HANDBOOK §8.3. Mọi output phải khớp schema này. */

/**
 * Câu chép nguyên văn từ chunk nguồn, chứng minh đáp án. Mặc định rỗng để thiếu câu trích là lỗi bám
 * nguồn (sửa được ở lượt sau, xem `groundQuotes`), không phải lỗi hình dạng.
 */
const sourceQuote = z.string().default('');

export const MultipleChoiceQuestionOutput = z.object({
  type: z.literal('MULTIPLE_CHOICE'),
  prompt: z.string().min(10),
  /** Đoạn trích nguyên văn từ chunk để đọc rồi trả lời; bỏ trống với câu thường. */
  passage: z.string().min(40).max(600).optional(),
  options: z.array(z.object({ content: z.string().min(1), isCorrect: z.boolean() })).length(4),
  explanation: z.string().min(10),
  sourceChunkId: z.string(),
  sourceQuote,
});

export const TrueFalseQuestionOutput = z.object({
  type: z.literal('TRUE_FALSE'),
  prompt: z.string().min(10),
  statement: z.string().min(5),
  answer: z.boolean(),
  explanation: z.string().min(10),
  sourceChunkId: z.string(),
  sourceQuote,
});

export const ShortAnswerQuestionOutput = z.object({
  type: z.literal('SHORT_ANSWER'),
  prompt: z.string().min(10),
  modelAnswer: z.string().min(3).max(300),
  explanation: z.string().min(10),
  sourceChunkId: z.string(),
  sourceQuote,
});

export const FillBlankQuestionOutput = z.object({
  type: z.literal('FILL_BLANK'),
  prompt: z.string().min(10),
  blankHint: z.string().min(1).max(100),
  answer: z.string().min(1).max(200),
  /** Từ nhiễu cùng loại cho ngân hàng từ (G3). */
  distractors: z.array(z.string().min(1).max(200)).min(2).max(4),
  explanation: z.string().min(10),
  sourceChunkId: z.string(),
  sourceQuote,
});

export const MatchingQuestionOutput = z.object({
  type: z.literal('MATCHING'),
  prompt: z.string().min(10),
  pairs: z
    .array(z.object({ left: z.string().min(1).max(200), right: z.string().min(1).max(300) }))
    .min(3)
    .max(5),
  explanation: z.string().min(10),
  sourceChunkId: z.string(),
  sourceQuote,
});

export const OrderingQuestionOutput = z.object({
  type: z.literal('ORDERING'),
  prompt: z.string().min(10),
  /** Các bước theo ĐÚNG thứ tự; client nhận bản xáo. */
  steps: z.array(z.string().min(1).max(300)).min(3).max(7),
  explanation: z.string().min(10),
  sourceChunkId: z.string(),
  sourceQuote,
});

export const QuestionOutput = z.discriminatedUnion('type', [
  MultipleChoiceQuestionOutput,
  TrueFalseQuestionOutput,
  ShortAnswerQuestionOutput,
  FillBlankQuestionOutput,
  MatchingQuestionOutput,
  OrderingQuestionOutput,
]);

export const ExerciseOutput = z.object({
  title: z.string().min(1).max(200),
  instruction: z.string().min(1).max(500),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']),
  questions: z.array(QuestionOutput).min(1).max(10),
});

export const LessonOutput = z.object({
  title: z.string().min(5).max(200),
  summary: z.string().min(20).max(500),
  contentMd: z.string().min(200).max(12000),
  estimatedMinutes: z.number().int().min(1).max(60),
  sourceChunkIds: z.array(z.string()).min(1),
  exercises: z.array(ExerciseOutput).min(1).max(5),
});

export const OutlineNodeOutput = z.object({
  title: z.string().min(3).max(200),
  description: z.string().min(10).max(500),
  chunkIds: z.array(z.string()).min(1),
});

export const OutlineOutput = z.object({
  courseTitle: z.string().min(3).max(200),
  language: z.enum(['vi', 'en']),
  nodes: z.array(OutlineNodeOutput).min(1).max(20),
});

/** outline@3 (G2): outline theo chương — mỗi chương có bí kíp, khái niệm và kế hoạch bài. */
export const ConceptOutput = z.object({
  term: z.string().min(1).max(120),
  definition: z.string().min(5).max(600),
  chunkId: z.string(),
});

export const UnitOutput = z.object({
  title: z.string().min(3).max(200),
  guidebookMd: z.string().min(10).max(4000),
  concepts: z.array(ConceptOutput).max(15),
  nodes: z.array(OutlineNodeOutput).min(1).max(8),
});

export const UnitOutlineOutput = z.object({
  courseTitle: z.string().min(3).max(200),
  language: z.enum(['vi', 'en']),
  units: z.array(UnitOutput).min(1).max(30),
});

export type ConceptOutputT = z.infer<typeof ConceptOutput>;
export type UnitOutputT = z.infer<typeof UnitOutput>;
export type UnitOutlineOutputT = z.infer<typeof UnitOutlineOutput>;
export type QuestionOutputT = z.infer<typeof QuestionOutput>;
export type ExerciseOutputT = z.infer<typeof ExerciseOutput>;
export type LessonOutputT = z.infer<typeof LessonOutput>;
export type OutlineNodeOutputT = z.infer<typeof OutlineNodeOutput>;
export type OutlineOutputT = z.infer<typeof OutlineOutput>;
