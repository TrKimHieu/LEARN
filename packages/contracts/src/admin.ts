import { z } from 'zod';
import { userPublicSchema } from './auth';
import { courseSummarySchema } from './course';
import { creditOrderSchema } from './credits';
import { aiCostMetricsSchema, aiJobSummarySchema, aiJobDetailSchema } from './ai';

/**
 * `GET /admin/metrics` — trước nằm riêng trong web (`admin-api.ts`); đưa vào contracts để API, web
 * và app mobile cùng một kiểu (admin service khai báo kiểu trả về bằng type này).
 */
export const adminMetricsSchema = z.object({
  generatedAt: z.string(),
  totals: z.object({
    users: z.number().int(),
    usersToday: z.number().int(),
    courses: z.number().int(),
    documents: z.number().int(),
    aiJobs: z.number().int(),
    aiJobsToday: z.number().int(),
    submissions: z.number().int(),
    totalCostUsd: z.number(),
    revenueVnd: z.number().int(),
    creditsOutstanding: z.number().int(),
  }),
  dailyCosts: aiCostMetricsSchema,
});

export const adminUserSchema = userPublicSchema.extend({
  courseCount: z.number().int(),
  creditBalance: z.number().int(),
  createdAt: z.string(),
});

export const adminCourseSchema = courseSummarySchema.extend({
  ownerEmail: z.string(),
});

export const adminCreditOrderSchema = creditOrderSchema.extend({
  userId: z.string(),
  email: z.string(),
  paidVia: z.string().nullable(),
});

/** Cộng (dương) hoặc trừ (âm) credit bằng tay, luôn kèm lý do. */
export const adminAdjustCreditsSchema = z
  .object({
    amount: z
      .number()
      .int()
      .min(-10_000_000)
      .max(10_000_000)
      .refine((n) => n !== 0, 'Số credit phải khác 0'),
    note: z.string().trim().min(3).max(200),
    /** Khoá chống bấm hai lần do client sinh. */
    requestId: z.string().uuid(),
  })
  .strict();

export const adminAiJobListSchema = aiJobSummarySchema.extend({
  courseTitle: z.string(),
  requesterEmail: z.string(),
});

export const adminAiJobDetailSchema = aiJobDetailSchema.extend({
  courseTitle: z.string(),
  requesterEmail: z.string(),
});

export const auditLogEntrySchema = z.object({
  id: z.string(),
  actorEmail: z.string().nullable(),
  action: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  metadata: z.unknown().nullable(),
  createdAt: z.string(),
});

export type AdminMetrics = z.infer<typeof adminMetricsSchema>;
export type AdminUser = z.infer<typeof adminUserSchema>;
export type AdminCourse = z.infer<typeof adminCourseSchema>;
export type AdminCreditOrder = z.infer<typeof adminCreditOrderSchema>;
export type AdminAdjustCreditsInput = z.infer<typeof adminAdjustCreditsSchema>;
export type AdminAiJobList = z.infer<typeof adminAiJobListSchema>;
export type AdminAiJobDetail = z.infer<typeof adminAiJobDetailSchema>;
export type AuditLogEntry = z.infer<typeof auditLogEntrySchema>;
