import { z } from 'zod';
import { lessonSummarySchema } from './lesson';

/** Trạng thái sinh nội dung của một chương (pipeline hai pha, spec §4 1.1). */
export const unitStatusSchema = z.enum(['PENDING', 'GENERATING', 'READY', 'FAILED']);
export type UnitStatus = z.infer<typeof unitStatusSchema>;

export const pathUnitSchema = z.object({
  id: z.string(),
  title: z.string(),
  orderIndex: z.number().int(),
  status: unitStatusSchema,
  guidebookMd: z.string().nullable(),
  lessons: z.array(lessonSummarySchema),
  completedCount: z.number().int(),
  lessonCount: z.number().int(),
});
export type PathUnit = z.infer<typeof pathUnitSchema>;

/** Lộ trình khoá học: chương → bài, kèm tiến độ của người đang xem. Không khoá bài nào. */
export const coursePathSchema = z.object({
  courseId: z.string(),
  units: z.array(pathUnitSchema),
});
export type CoursePath = z.infer<typeof coursePathSchema>;
