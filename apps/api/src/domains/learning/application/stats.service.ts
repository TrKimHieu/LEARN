import { Injectable } from '@nestjs/common';
import { findTerms, type RecordReadingInput, type StudyStats } from '@learn/contracts';
import { localDayKey, previousDayKey } from '../../../core/day-key';
import { strengthAt } from '../../../core/srs/mastery';
import { studyByDay } from '../../../core/study-time';
import { env } from '../../../environment';
import { PrismaService } from '../../../infra/services';
import { readableCourseWhere } from '../../courses/infrastructure/repositories/course.repository';
import { mergeUnits } from './unit-accuracy';

const DAYS = 7;
const MASTERED = 0.8;
const MISTAKE_LIMIT = 200;
const WEAK_LIMIT = 5;

/** Thống kê học tập (spec §4 6.3): phút theo ngày, bài thuộc, tỉ lệ đúng theo chương, thuật ngữ hay sai. */
@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Ghi một lượt đọc bài. Đồng hồ máy chạy nhanh thì ghi vào lúc này, không ghi vào tương lai. */
  async recordReading(userId: string, input: RecordReadingInput, now = new Date()) {
    const at = new Date(input.readAt);
    await this.prisma.client.readingSession.createMany({
      data: { id: input.id, userId, durationMs: input.durationMs, readAt: at > now ? now : at },
      skipDuplicates: true,
    });
    return { id: input.id };
  }

  async stats(userId: string, now = new Date()): Promise<StudyStats> {
    const db = this.prisma.client;
    const courses = await db.course.findMany({
      where: readableCourseWhere(userId),
      select: { id: true, title: true },
    });
    const courseIds = courses.map((c) => c.id);
    const titles = new Map(courses.map((c) => [c.id, c.title]));
    const inCourses = { deletedAt: null, courseId: { in: courseIds } };

    const [byDay, masteries, units, mistakes, concepts] = await Promise.all([
      studyByDay(
        db,
        userId,
        new Date(now.getTime() - (2 * DAYS + 1) * 86_400_000),
        env.APP_TIMEZONE,
      ),
      db.lessonMastery.findMany({ where: { userId, lesson: inCourses } }),
      db.$queryRaw<
        Array<{
          unitId: string;
          unitTitle: string;
          lessonId: string;
          courseId: string;
          correct: number;
          total: number;
        }>
      >`
        SELECT u."id" AS "unitId", u."title" AS "unitTitle", u."courseId", l."id" AS "lessonId",
               COUNT(*) FILTER (WHERE a."isCorrect")::int AS "correct", COUNT(*)::int AS "total"
        FROM "SubmissionAnswer" a
        JOIN "Submission" s ON s."id" = a."submissionId"
        JOIN "Exercise" e ON e."id" = s."exerciseId"
        JOIN "Lesson" l ON l."id" = e."lessonId"
        JOIN "Unit" u ON u."id" = l."unitId"
        WHERE s."userId" = ${userId} AND l."deletedAt" IS NULL AND u."courseId" = ANY(${courseIds})
        GROUP BY u."id", l."id"
        ORDER BY u."courseId", u."orderIndex", l."orderIndex"`,
      db.mistakeItem.findMany({
        where: {
          userId,
          resolvedAt: null,
          question: { exercise: { lesson: inCourses } },
        },
        select: {
          wrongCount: true,
          question: {
            select: {
              prompt: true,
              explanation: true,
              exercise: { select: { lesson: { select: { courseId: true } } } },
            },
          },
        },
        orderBy: { wrongCount: 'desc' },
        take: MISTAKE_LIMIT,
      }),
      db.concept.findMany({
        where: { courseId: { in: courseIds } },
        select: { id: true, courseId: true, term: true, definition: true, aliases: true },
      }),
    ]);

    const wrong = new Map<string, number>();
    for (const m of mistakes) {
      const courseId = m.question.exercise.lesson.courseId;
      const own = concepts.filter((c) => c.courseId === courseId);
      const text = `${m.question.prompt}\n${m.question.explanation ?? ''}`;
      for (const id of new Set(findTerms(text, own).map((x) => x.concept.id)))
        wrong.set(id, (wrong.get(id) ?? 0) + m.wrongCount);
    }

    const days: StudyStats['days'] = [];
    for (
      let day = localDayKey(now, env.APP_TIMEZONE);
      days.length < 2 * DAYS;
      day = previousDayKey(day)
    )
      days.unshift({ day, minutes: byDay.get(day)?.minutes ?? 0 });
    const previous = days.splice(0, DAYS);

    return {
      days,
      previousMinutes: previous.reduce((n, d) => n + d.minutes, 0),
      masteredLessons: masteries.filter(
        (m) => strengthAt(m.halfLifeDays, m.lastPracticedAt, now) >= MASTERED,
      ).length,
      units: mergeUnits(units).map((u) => ({ ...u, courseTitle: titles.get(u.courseId) ?? '' })),
      weakConcepts: concepts
        .filter((c) => wrong.has(c.id))
        .map((c) => ({
          term: c.term,
          definition: c.definition,
          courseId: c.courseId,
          courseTitle: titles.get(c.courseId) ?? '',
          wrongCount: wrong.get(c.id)!,
        }))
        .sort((a, b) => b.wrongCount - a.wrongCount)
        .slice(0, WEAK_LIMIT),
    };
  }
}
