import { z } from 'zod';
import { lessonSummarySchema } from './lesson';

/** Trạng thái sinh nội dung của một chương (pipeline hai pha, spec §4 1.1). */
export const unitStatusSchema = z.enum(['PENDING', 'GENERATING', 'READY', 'FAILED']);
export type UnitStatus = z.infer<typeof unitStatusSchema>;

/** Tiến trình sinh chương, suy từ job GENERATE_UNIT mới nhất. */
export const unitGenerationSchema = z.object({
  progress: z.number().int().min(0).max(100),
  queued: z.boolean(),
  /** Kẹt quá hạn: bấm tạo lại được. */
  stuck: z.boolean(),
  error: z.string().nullable(),
  /** Số bài không tạo được khi chương xong một phần; gọi lại API tạo chương để tạo nốt, không mất credit. */
  missing: z.number().int(),
  /** Đang tạo nốt các bài còn thiếu; bài đã có vẫn học được. */
  retrying: z.boolean().optional(),
});
export type UnitGeneration = z.infer<typeof unitGenerationSchema>;

export const pathUnitSchema = z.object({
  id: z.string(),
  title: z.string(),
  orderIndex: z.number().int(),
  status: unitStatusSchema,
  guidebookMd: z.string().nullable(),
  lessons: z.array(
    lessonSummarySchema.extend({
      /** Độ thành thạo 0..1 lúc đọc (spec §4 3.2); null = chưa luyện. ≥0,8 vàng · 0,5–0,8 mờ · <0,5 nứt. */
      strength: z.number().nullable(),
    }),
  ),
  completedCount: z.number().int(),
  lessonCount: z.number().int(),
  /** Mọi bài của chương có strength ≥ 0,8. */
  mastered: z.boolean(),
  /** Rương cuối chương; null với chương chưa có bài. */
  chest: z.enum(['LOCKED', 'READY', 'OPENED']).nullable().optional(),
  generation: unitGenerationSchema.nullable().optional(),
});
export type PathUnit = z.infer<typeof pathUnitSchema>;

/** Lộ trình khoá học: chương → bài, kèm tiến độ của người đang xem. Không khoá bài nào. */
export const coursePathSchema = z.object({
  courseId: z.string(),
  units: z.array(pathUnitSchema),
  /** Lần đầu mọi chương đều thuộc; null = chưa. */
  masteredAt: z.string().nullable().optional(),
});
export type CoursePath = z.infer<typeof coursePathSchema>;
