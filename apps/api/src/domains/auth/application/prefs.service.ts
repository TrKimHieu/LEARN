import { Injectable } from '@nestjs/common';
import type { UpdateUserPrefsInput, UserPrefs } from '@learn/contracts';
import { ApiError } from '../../../core/exceptions/errors';
import { PrismaService } from '../../../infra/services';
import { readableCourseWhere } from '../../courses/infrastructure/repositories/course.repository';

const DEFAULT_GOAL = 10;
const DEFAULT_REMINDER_HOUR = 19;

/** Tuỳ chọn học (spec §5 5.1, 5.2): khoá đang học, mục tiêu phút mỗi ngày. */
@Injectable()
export class PrefsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string): Promise<UserPrefs> {
    const row = await this.prisma.client.userPrefs.findUnique({ where: { userId } });
    return this.toPublic(userId, row);
  }

  async update(userId: string, input: UpdateUserPrefsInput): Promise<UserPrefs> {
    if (input.activeCourseId && !(await this.canRead(userId, input.activeCourseId)))
      throw ApiError.notFound('Không tìm thấy khoá học.');
    const data = {
      ...(input.dailyGoalMinutes !== undefined ? { dailyGoalMinutes: input.dailyGoalMinutes } : {}),
      ...(input.reminderHour !== undefined ? { reminderHour: input.reminderHour } : {}),
      ...(input.activeCourseId !== undefined ? { activeCourseId: input.activeCourseId } : {}),
    };
    const row = await this.prisma.client.userPrefs.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
    return this.toPublic(userId, row);
  }

  private async toPublic(
    userId: string,
    row: { dailyGoalMinutes: number; reminderHour: number; activeCourseId: string | null } | null,
  ): Promise<UserPrefs> {
    const courseId = row?.activeCourseId ?? null;
    return {
      dailyGoalMinutes: (row?.dailyGoalMinutes ?? DEFAULT_GOAL) as UserPrefs['dailyGoalMinutes'],
      reminderHour: row?.reminderHour ?? DEFAULT_REMINDER_HOUR,
      // Mất quyền đọc (bị gỡ khỏi khoá, khoá bị xoá) thì coi như chưa chọn.
      activeCourseId: courseId && (await this.canRead(userId, courseId)) ? courseId : null,
    };
  }

  private async canRead(userId: string, courseId: string): Promise<boolean> {
    const c = await this.prisma.client.course.findFirst({
      where: { id: courseId, ...readableCourseWhere(userId) },
      select: { id: true },
    });
    return c !== null;
  }
}
