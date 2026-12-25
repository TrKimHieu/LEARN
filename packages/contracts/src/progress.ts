import { z } from 'zod';

export const progressStatusSchema = z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED']);

export const progressOverviewSchema = z.object({
  courseCount: z.number().int(),
  completedLessons: z.number().int(),
  totalLessons: z.number().int(),
  averageScore: z.number().nullable(),
  activeStreak: z.number().int().default(0),
  /** Số freeze còn (tối đa 2): ngày lỡ học được tự lấp để giữ chuỗi (spec §4 4.1). */
  streakFreezes: z.number().int().default(0),
  /** Ngày học gần nhất (YYYY-MM-DD, giờ APP_TIMEZONE): có nộp bài hoặc ôn thẻ/câu hỏi. */
  lastStudyDay: z.string().nullable().default(null),
  /** XP do server tính (spec 2026-11-20). Tuần bắt đầu thứ Hai theo APP_TIMEZONE. */
  xpToday: z.number().int().default(0),
  xpThisWeek: z.number().int().default(0),
  xpTotal: z.number().int().default(0),
  /** Trần XP mỗi ngày; vượt trần thì tiến độ vẫn lưu, không cộng XP. */
  dailyXpCap: z.number().int().default(100),
  /** Phút đã làm bài hôm nay (APP_TIMEZONE), cộng từ `durationMs` các lượt nộp và ước 8 giây mỗi lượt ôn thẻ, làm tròn lên. */
  minutesToday: z.number().int().default(0),
});

/** Lịch học một năm gần nhất: ngày có học và ngày nghỉ được lấp để giữ chuỗi. Ngày là YYYY-MM-DD theo APP_TIMEZONE. */
export const studyCalendarSchema = z.object({
  today: z.string(),
  studied: z.array(z.string()),
  frozen: z.array(z.string()),
});
export type StudyCalendar = z.infer<typeof studyCalendarSchema>;

export const progressCourseSchema = z.object({
  courseId: z.string(),
  courseTitle: z.string(),
  completed: z.number().int(),
  total: z.number().int(),
  percent: z.number().min(0).max(100),
});

export const historyItemSchema = z.object({
  id: z.string(),
  /** Đủ để bấm vào một dòng lịch sử là tới đúng bài tập đã làm (FR-PROGRESS-05). */
  courseId: z.string(),
  lessonId: z.string(),
  exerciseId: z.string(),
  passed: z.boolean(),
  lessonTitle: z.string(),
  courseTitle: z.string(),
  exerciseTitle: z.string().nullable(),
  score: z.number().int(),
  maxScore: z.number().int(),
  createdAt: z.string(),
});

/** Trang lịch sử — cursor là id lượt nộp cuối trang trước (FR-PROGRESS-06, NFR-PERF-02). */
export const historyPageSchema = z.object({
  items: z.array(historyItemSchema),
  nextCursor: z.string().nullable(),
});

export const courseProgressSchema = z.object({
  lessons: z.array(
    z.object({
      lessonId: z.string(),
      lessonTitle: z.string(),
      orderIndex: z.number().int(),
      status: progressStatusSchema,
      bestScore: z.number().int().nullable(),
    }),
  ),
});

export type ProgressOverview = z.infer<typeof progressOverviewSchema>;
export type ProgressCourse = z.infer<typeof progressCourseSchema>;
export type HistoryItem = z.infer<typeof historyItemSchema>;
export type HistoryPage = z.infer<typeof historyPageSchema>;
export type CourseProgress = z.infer<typeof courseProgressSchema>;
