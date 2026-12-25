import { Injectable } from '@nestjs/common';
import type {
  ProgressOverview,
  ProgressCourse,
  HistoryPage,
  CourseProgress,
  StudyCalendar,
} from '@learn/contracts';
import { ApiError } from '../../../core/exceptions/errors';
import { env } from '../../../environment';
import { CourseRepository } from '../../courses/infrastructure/repositories/course.repository';
import { LessonRepository } from '../infrastructure/repositories/lesson.repository';
import { LearningProgressRepository } from '../infrastructure/repositories/learning-progress.repository';
import { SubmissionRepository } from '../infrastructure/repositories/submission.repository';
import { XpService } from '../../gamification/application/xp.service';
import { localDayKey, utcDayKey } from '../../../core/day-key';
import { studyByDay } from '../../../core/study-time';
import { computeStreak } from '../../../core/srs/streak';
import { PrismaService } from '../../../infra/services';

/**
 * Chuỗi ngày học liên tiếp chỉ cần nhìn lại tối đa ngần này ngày. Chuỗi dài hơn 1 năm
 * không phải thứ sản phẩm này hứa, và đây là cận trên cứng cho khối lượng dữ liệu đọc lên.
 */
const STREAK_LOOKBACK_DAYS = 366;

const DAY_MS = 86_400_000;

@Injectable()
export class ProgressService {
  constructor(
    private readonly courses: CourseRepository,
    private readonly lessons: LessonRepository,
    private readonly progress: LearningProgressRepository,
    private readonly submissions: SubmissionRepository,
    private readonly xp: XpService,
    private readonly prisma: PrismaService,
  ) {}

  async overview(userId: string): Promise<ProgressOverview> {
    const [courseCount, totalLessons, completedLessons, scores, study, xp, minutesToday] =
      await Promise.all([
        this.courses.countReadable(userId),
        this.lessons.countForOwner(userId),
        this.progress.countCompleted(userId),
        // score trong Submission là điểm % (0-100) đã chia tỷ lệ khi nộp bài (xem exercises.service).
        // Trung bình tính bằng `aggregate` trong Postgres; bản trước kéo TOÀN BỘ Submission của
        // người dùng về Node chỉ để cộng lại — không giới hạn, lớn dần mãi theo thời gian dùng.
        this.submissions.averageForUser(userId),
        this.studyDays(userId),
        this.xp.summary(userId),
        this.minutesToday(userId),
      ]);

    return {
      courseCount,
      totalLessons,
      completedLessons,
      averageScore: scores._avg.score == null ? null : Math.round(scores._avg.score * 10) / 10,
      activeStreak: study.streak,
      streakFreezes: study.freezes,
      lastStudyDay: study.lastStudyDay,
      ...xp,
      minutesToday,
    };
  }

  /** Phút học hôm nay theo APP_TIMEZONE. Một ngày địa phương nằm gọn trong 26 giờ gần nhất. */
  private async minutesToday(userId: string, now = new Date()): Promise<number> {
    const since = new Date(now.getTime() - 26 * 3_600_000);
    const days = await studyByDay(this.prisma.client, userId, since, env.APP_TIMEZONE);
    return days.get(localDayKey(now, env.APP_TIMEZONE))?.minutes ?? 0;
  }

  /** Cùng cách tính với chuỗi ngày: lịch không bao giờ lệch con số chuỗi đang hiện. */
  async calendar(userId: string): Promise<StudyCalendar> {
    const { studied, frozen } = await this.studyDays(userId);
    return { today: localDayKey(new Date(), env.APP_TIMEZONE), studied, frozen };
  }

  async perCourse(userId: string): Promise<{ courses: ProgressCourse[] }> {
    const courses = await this.courses.findManyWithLessonCount(userId);
    const rows = await this.progress.completedByCourse(userId);
    const doneMap = new Map(rows.map((r) => [r.courseId, r._count._all]));

    return {
      courses: courses.map((c) => {
        const total = c._count.lessons;
        const completed = doneMap.get(c.id) ?? 0;
        return {
          courseId: c.id,
          courseTitle: c.title,
          completed,
          total,
          // Khoá học chưa có bài học nào: 0/0 là 0%, không phải chia cho 0. Bản trước dùng
          // `Math.max(total, 1)` nên màn hình hiện "0/1" cho khoá học rỗng.
          percent: total === 0 ? 0 : Math.round((completed / total) * 100),
        };
      }),
    };
  }

  async history(userId: string, limit = 20, cursor?: string): Promise<HistoryPage> {
    // Lấy dư một dòng để biết còn trang sau hay không mà không cần COUNT.
    const rows = await this.submissions.page(userId, limit + 1, cursor);
    const hasMore = rows.length > limit;
    const subs = hasMore ? rows.slice(0, limit) : rows;
    return {
      nextCursor: hasMore ? (subs.at(-1)?.id ?? null) : null,
      items: subs.map((s) => ({
        id: s.id,
        courseId: s.exercise.lesson.course.id,
        lessonId: s.exercise.lesson.id,
        exerciseId: s.exerciseId,
        passed: s.score >= s.exercise.passScore,
        lessonTitle: s.exercise.lesson.title,
        courseTitle: s.exercise.lesson.course.title,
        exerciseTitle: s.exercise.title,
        score: s.score,
        maxScore: s.maxScore,
        createdAt: s.createdAt.toISOString(),
      })),
    };
  }

  async courseProgress(userId: string, courseId: string): Promise<CourseProgress> {
    const course = await this.courses.findReadable(courseId, userId);
    if (!course) throw ApiError.notFound('Không tìm thấy khóa học.');

    const [lessons, progress] = await Promise.all([
      this.lessons.listLightForCourse(course.id),
      this.progress.findForCourse(userId, course.id),
    ]);

    const map = new Map(progress.map((p) => [p.lessonId, p]));
    return {
      lessons: lessons.map((l) => {
        const p = map.get(l.id);
        return {
          lessonId: l.id,
          lessonTitle: l.title,
          orderIndex: l.orderIndex,
          status: p?.status ?? 'NOT_STARTED',
          bestScore: p?.bestScore ?? null,
        };
      }),
    };
  }

  /**
   * Ngày học = có nộp bài hoặc ôn thẻ/câu hỏi. Trả số ngày liên tiếp tính tới hôm nay (hoặc hôm qua, nếu hôm nay chưa học).
   *
   * Hai điều đáng chú ý:
   *
   * 1. Bản gốc dùng `findMany({ distinct: ['createdAt'] })`. `createdAt` là timestamp độ phân
   *    giải mili-giây nên gần như mọi dòng đều "distinct" — câu đó thực chất tải **toàn bộ**
   *    lượt nộp của người dùng về Node, không `take`, chỉ để rút ra một tập ngày. Nay gom ngày
   *    ngay trong Postgres và chặn cửa sổ nhìn lại.
   *
   * 2. Ngày cắt theo `APP_TIMEZONE` (mặc định `Asia/Ho_Chi_Minh`), không theo UTC. Cột
   *    `createdAt` là `TIMESTAMP(3)` **không** mang múi giờ và Prisma ghi giá trị UTC vào đó,
   *    nên phải nói rõ cả hai bước: `AT TIME ZONE 'UTC'` để gán ý nghĩa cho con số, rồi
   *    `AT TIME ZONE <tz>` để đổi sang giờ địa phương. Thiếu bước đầu thì kết quả phụ thuộc
   *    biến `TimeZone` của phiên Postgres — chạy máy khác ra số khác.
   */
  private async studyDays(userId: string): Promise<{
    streak: number;
    lastStudyDay: string | null;
    freezes: number;
    studied: string[];
    frozen: string[];
  }> {
    const tz = env.APP_TIMEZONE;
    const since = new Date(Date.now() - STREAK_LOOKBACK_DAYS * DAY_MS);
    const [rows, state] = await Promise.all([
      this.submissions.distinctStudyDays(userId, since, tz, STREAK_LOOKBACK_DAYS),
      this.prisma.client.streakState.findUnique({ where: { userId } }),
    ]);
    const freezes = state?.freezesAvailable ?? 0;
    const usedDays = state?.freezeUsedDays ?? [];
    if (rows.length === 0)
      return { streak: 0, lastStudyDay: null, freezes, studied: [], frozen: usedDays };

    // `date_trunc` trả `timestamp` không múi giờ, mang đúng ngày địa phương; Prisma dựng Date
    // coi nó là UTC, nên đọc lại bằng các getter UTC là ra đúng ngày ấy.
    const studied = new Set(rows.map((r) => utcDayKey(r.day)));
    const lastStudyDay = utcDayKey(rows[0]!.day);

    // Freeze (spec §4 4.1): tự lấp ngày lỡ, thưởng mỗi mốc 7 ngày. Chỉ ghi khi có thay đổi.
    const result = computeStreak({
      studied,
      frozen: new Set(usedDays),
      freezes,
      lastAwardDay: state?.lastAwardDay ?? null,
      today: localDayKey(new Date(), tz),
    });
    const frozen = [...usedDays, ...result.newlyFrozen];
    if (
      result.newlyFrozen.length > 0 ||
      result.freezes !== freezes ||
      result.lastAwardDay !== (state?.lastAwardDay ?? null)
    ) {
      const data = {
        freezesAvailable: result.freezes,
        lastAwardDay: result.lastAwardDay,
        freezeUsedDays: frozen,
      };
      try {
        await this.prisma.client.streakState.upsert({
          where: { userId },
          create: { userId, ...data },
          update: data,
        });
      } catch (e) {
        // Hai lượt đọc đầu tiên cùng tạo dòng: lượt kia đã ghi đúng kết quả này (cùng đầu vào).
        if ((e as { code?: string })?.code !== 'P2002') throw e;
      }
    }
    return {
      streak: result.streak,
      lastStudyDay,
      freezes: result.freezes,
      studied: [...studied],
      frozen,
    };
  }
}

// Giữ đường import cũ (test, integration) sau khi tách hàm ngày sang `core/day-key.ts`.
export { localDayKey, previousDayKey, utcDayKey } from '../../../core/day-key';
