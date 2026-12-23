import { z } from 'zod';

/** Mục tiêu phút mỗi ngày (spec §5 5.2). */
export const dailyGoalMinutesSchema = z.union([
  z.literal(5),
  z.literal(10),
  z.literal(15),
  z.literal(20),
]);

export const reminderHourSchema = z.number().int().min(5).max(23);

export const userPrefsSchema = z.object({
  reminderHour: reminderHourSchema.default(19),
  dailyGoalMinutes: dailyGoalMinutesSchema,
  /** Khoá đang học (spec §5 5.1); null = chưa chọn hoặc đã mất quyền đọc. */
  activeCourseId: z.string().nullable(),
});

export const updateUserPrefsSchema = z
  .object({
    dailyGoalMinutes: dailyGoalMinutesSchema.optional(),
    reminderHour: reminderHourSchema.optional(),
    activeCourseId: z.string().uuid().nullable().optional(),
  })
  .strict();

export type UserPrefs = z.infer<typeof userPrefsSchema>;
export type UpdateUserPrefsInput = z.infer<typeof updateUserPrefsSchema>;
