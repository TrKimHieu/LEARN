import { z } from 'zod';

/** Quyền của người đang xem trên một khoá học: chủ, hoặc người được chia sẻ (chỉ học). */
export const courseAccessSchema = z.enum(['OWNER', 'VIEWER']);
export type CourseAccess = z.infer<typeof courseAccessSchema>;

export const courseMemberSourceSchema = z.enum(['FRIEND', 'LINK']);

export const courseMemberSchema = z.object({
  userId: z.string(),
  displayName: z.string(),
  source: courseMemberSourceSchema,
  addedAt: z.string(),
});
export const courseMembersResponseSchema = z.object({ members: z.array(courseMemberSchema) });

export const addCourseMembersSchema = z
  .object({ userIds: z.array(z.string().uuid()).min(1).max(50) })
  .strict();

export const shareLinkResponseSchema = z.object({
  link: z.object({ url: z.string().url(), createdAt: z.string() }).nullable(),
});

/** Token trong link chia sẻ: base64url, đi thẳng vào truy vấn nên chặn mọi ký tự khác. */
export const shareTokenParamSchema = z.string().regex(/^[A-Za-z0-9_-]{22,64}$/);

export const sharePreviewSchema = z.object({
  courseId: z.string(),
  title: z.string(),
  ownerName: z.string(),
  lessonCount: z.number().int(),
});
export const joinShareResponseSchema = z.object({
  courseId: z.string(),
  access: courseAccessSchema,
});

export type CourseMember = z.infer<typeof courseMemberSchema>;
export type CourseMembersResponse = z.infer<typeof courseMembersResponseSchema>;
export type AddCourseMembersInput = z.infer<typeof addCourseMembersSchema>;
export type ShareLinkResponse = z.infer<typeof shareLinkResponseSchema>;
export type SharePreview = z.infer<typeof sharePreviewSchema>;
export type JoinShareResponse = z.infer<typeof joinShareResponseSchema>;
