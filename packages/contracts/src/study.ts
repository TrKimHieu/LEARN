import { z } from 'zod';

/** Thống kê học tập (spec §4 6.3). */
export const studyStatsSchema = z.object({
  /** 7 ngày gần nhất, cũ trước mới sau; `day` là YYYY-MM-DD. */
  days: z.array(z.object({ day: z.string(), minutes: z.number().int() })),
  masteredLessons: z.number().int(),
  units: z.array(
    z.object({
      unitId: z.string(),
      unitTitle: z.string(),
      courseId: z.string(),
      courseTitle: z.string(),
      correct: z.number().int(),
      total: z.number().int(),
    }),
  ),
  weakConcepts: z.array(
    z.object({
      term: z.string(),
      definition: z.string(),
      courseId: z.string(),
      courseTitle: z.string(),
      wrongCount: z.number().int(),
    }),
  ),
});

const noteSchema = z.string().trim().max(1000, { message: 'Ghi chú tối đa 1000 ký tự.' });

export const bookmarkSchema = z.object({
  id: z.string(),
  lessonId: z.string(),
  lessonTitle: z.string(),
  courseId: z.string(),
  courseTitle: z.string(),
  /** null = lưu cả bài học. */
  questionId: z.string().nullable(),
  prompt: z.string().nullable(),
  note: z.string().nullable(),
  createdAt: z.string(),
});
export const bookmarkListSchema = z.object({ bookmarks: z.array(bookmarkSchema) });
/** Lưu bài học hoặc câu hỏi; lưu lại mục đã có thì chỉ cập nhật ghi chú. */
export const saveBookmarkSchema = z
  .object({
    lessonId: z.string().uuid(),
    questionId: z.string().uuid().optional(),
    note: noteSchema.optional(),
  })
  .strict();

export type StudyStats = z.infer<typeof studyStatsSchema>;
export type Bookmark = z.infer<typeof bookmarkSchema>;
export type BookmarkList = z.infer<typeof bookmarkListSchema>;
export type SaveBookmarkInput = z.infer<typeof saveBookmarkSchema>;
