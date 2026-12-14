import { z } from 'zod';

export const notificationTypeSchema = z.enum([
  'COURSE_SHARED',
  'COURSE_DELETED',
  'COURSE_ACCESS_REMOVED',
  'AI_JOB_FINISHED',
  'REVIEW_DUE',
]);
export type NotificationType = z.infer<typeof notificationTypeSchema>;

/** COURSE_SHARED / COURSE_DELETED / COURSE_ACCESS_REMOVED. */
export const coursePayloadSchema = z.object({
  courseId: z.string(),
  courseTitle: z.string(),
  actorName: z.string(),
});
export type CourseNotificationPayload = z.infer<typeof coursePayloadSchema>;

/** AI_JOB_FINISHED: sinh khoá học (COURSE) hoặc sinh thẻ (FLASHCARDS) xong hay lỗi. */
export const aiJobFinishedPayloadSchema = z.object({
  kind: z.enum(['COURSE', 'FLASHCARDS']),
  status: z.enum(['SUCCEEDED', 'FAILED']),
  courseId: z.string().nullable(),
  deckId: z.string().nullable(),
});
export type AiJobFinishedPayload = z.infer<typeof aiJobFinishedPayloadSchema>;

/** REVIEW_DUE: `day` là ngày địa phương YYYY-MM-DD, dùng chống gửi trùng trong ngày. */
export const reviewDuePayloadSchema = z.object({
  day: z.string(),
  dueCount: z.number().int(),
});
export type ReviewDuePayload = z.infer<typeof reviewDuePayloadSchema>;

export const notificationPayloadSchema = z.union([
  coursePayloadSchema,
  aiJobFinishedPayloadSchema,
  reviewDuePayloadSchema,
]);
export type NotificationPayload = z.infer<typeof notificationPayloadSchema>;

export const notificationSchema = z.object({
  id: z.string(),
  type: notificationTypeSchema,
  payload: notificationPayloadSchema,
  readAt: z.string().nullable(),
  createdAt: z.string(),
});
export const notificationListSchema = z.object({
  notifications: z.array(notificationSchema),
  unread: z.number().int(),
});

export const markNotificationsReadSchema = z.union([
  z.object({ ids: z.array(z.string().uuid()).max(100) }).strict(),
  z.object({ all: z.literal(true) }).strict(),
]);

export const registerPushTokenSchema = z
  .object({
    token: z.string().startsWith('ExponentPushToken[').max(200),
    platform: z.enum(['android', 'ios']),
    /** Múi giờ IANA của thiết bị, vd "Asia/Ho_Chi_Minh". */
    timezone: z
      .string()
      .max(64)
      .refine((tz) => {
        try {
          new Intl.DateTimeFormat('en-US', { timeZone: tz });
          return true;
        } catch {
          return false;
        }
      }, 'Múi giờ không hợp lệ')
      .optional(),
  })
  .strict();

export type AppNotification = z.infer<typeof notificationSchema>;
export type NotificationList = z.infer<typeof notificationListSchema>;
export type MarkNotificationsReadInput = z.infer<typeof markNotificationsReadSchema>;
export type RegisterPushTokenInput = z.infer<typeof registerPushTokenSchema>;
