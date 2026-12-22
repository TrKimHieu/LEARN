import { z } from 'zod';

/**
 * Báo cáo vi phạm (Apple 1.2): khoá học được chia sẻ hoặc người dùng. `LESSON`/`CARD`: nội dung
 * AI sinh ra (chính sách AI-Generated Content của Google Play).
 */
export const reportTargetTypeSchema = z.enum(['COURSE', 'USER', 'LESSON', 'CARD']);
export const reportReasonSchema = z.enum([
  'SPAM',
  'INAPPROPRIATE',
  'HARASSMENT',
  'COPYRIGHT',
  'OTHER',
]);
export const reportStatusSchema = z.enum(['OPEN', 'DISMISSED', 'REMOVED']);

export const createReportSchema = z
  .object({
    targetType: reportTargetTypeSchema,
    targetId: z.string().uuid(),
    reason: reportReasonSchema,
    detail: z.string().trim().max(1000).optional(),
  })
  .strict();

export const blockedUserSchema = z.object({
  userId: z.string(),
  displayName: z.string(),
  blockedAt: z.string(),
});

export const blockedUsersSchema = z.object({ blocked: z.array(blockedUserSchema) });

export const adminReportSchema = z.object({
  id: z.string(),
  targetType: reportTargetTypeSchema,
  targetId: z.string(),
  /** Tên khoá học hoặc tên người dùng bị báo cáo; `null` khi đối tượng không còn. */
  targetLabel: z.string().nullable(),
  reason: reportReasonSchema,
  detail: z.string().nullable(),
  status: reportStatusSchema,
  reporterName: z.string(),
  createdAt: z.string(),
});

export const adminReportListSchema = z.object({ reports: z.array(adminReportSchema) });

/** DISMISS: bỏ qua / đã xem. REMOVE: gỡ khoá học (COURSE) hoặc khoá tài khoản (USER). */
export const resolveReportSchema = z.object({ action: z.enum(['DISMISS', 'REMOVE']) }).strict();

export const REPORT_REASON_LABEL: Record<z.infer<typeof reportReasonSchema>, string> = {
  SPAM: 'Spam hoặc quảng cáo',
  INAPPROPRIATE: 'Nội dung phản cảm',
  HARASSMENT: 'Quấy rối hoặc thù ghét',
  COPYRIGHT: 'Vi phạm bản quyền',
  OTHER: 'Lý do khác',
};

export type ReportTargetType = z.infer<typeof reportTargetTypeSchema>;
export type ReportReason = z.infer<typeof reportReasonSchema>;
export type CreateReportInput = z.infer<typeof createReportSchema>;
export type BlockedUser = z.infer<typeof blockedUserSchema>;
export type BlockedUsers = z.infer<typeof blockedUsersSchema>;
export type AdminReport = z.infer<typeof adminReportSchema>;
export type AdminReportList = z.infer<typeof adminReportListSchema>;
export type ResolveReportInput = z.infer<typeof resolveReportSchema>;
