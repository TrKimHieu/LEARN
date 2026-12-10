import { z } from 'zod';

export const notificationTypeSchema = z.enum([
  'COURSE_SHARED',
  'COURSE_DELETED',
  'COURSE_ACCESS_REMOVED',
]);
export type NotificationType = z.infer<typeof notificationTypeSchema>;

export const notificationPayloadSchema = z.object({
  courseId: z.string(),
  courseTitle: z.string(),
  actorName: z.string(),
});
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
  })
  .strict();

export type AppNotification = z.infer<typeof notificationSchema>;
export type NotificationList = z.infer<typeof notificationListSchema>;
export type MarkNotificationsReadInput = z.infer<typeof markNotificationsReadSchema>;
export type RegisterPushTokenInput = z.infer<typeof registerPushTokenSchema>;
