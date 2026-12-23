import { Injectable } from '@nestjs/common';
import { newId } from '@learn/db';
import type { Prisma } from '@learn/db';
import { env } from '../../../environment';
import { PrismaService } from '../../../infra/services';
import { localDayKey } from '../../../core/day-key';
import { COURSE_MASTERED_XP, xpMultiplier } from './game-rules';
import {
  BONUS_SOURCES,
  DAILY_XP_CAP,
  grantable,
  REVIEW_XP,
  submissionXp,
  weekStartKey,
  type BonusSource,
  type XpSource,
} from './xp-rules';

export interface XpSummary {
  xpToday: number;
  xpThisWeek: number;
  xpTotal: number;
  dailyXpCap: number;
}

@Injectable()
export class XpService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Ghi XP trong transaction của hành động học. Khoá tư vấn theo người dùng để hai hành động song
   * song không cùng đọc tổng hôm nay rồi cùng vượt trần. Khoá duy nhất (user, nguồn, mã, ngày) chặn
   * cộng hai lần một nguồn trong ngày (kể cả khi transaction thử lại). Trả số XP thật sự cộng.
   */
  async award(
    tx: Prisma.TransactionClient,
    input: { userId: string; source: XpSource; refId: string; passed?: boolean },
    now = new Date(),
  ): Promise<number> {
    const day = localDayKey(now, env.APP_TIMEZONE);
    await this.lock(tx, input.userId);
    const [today, game] = await Promise.all([
      // Thưởng nhiệm vụ và rương không ăn vào trần XP của việc học.
      tx.xpEvent.aggregate({
        where: { userId: input.userId, day, source: { notIn: [...BONUS_SOURCES] } },
        _sum: { amount: true },
      }),
      tx.gameState.findUnique({ where: { userId: input.userId } }),
    ]);
    const base = input.source === 'SUBMISSION' ? submissionXp(input.passed ?? false) : REVIEW_XP;
    const scaled = Math.ceil(base * xpMultiplier(game, now));
    const amount = grantable(scaled, today._sum.amount ?? 0);
    if (amount <= 0) return 0;
    return (await this.write(tx, { ...input, day, amount })) ? amount : 0;
  }

  /** Thưởng cố định ngoài trần ngày (nhiệm vụ, rương, thuộc khoá); trùng khoá trong ngày thì thôi. */
  bonus(
    tx: Prisma.TransactionClient,
    input: { userId: string; source: BonusSource; refId: string; amount: number },
    now = new Date(),
  ): Promise<boolean> {
    return this.write(tx, { ...input, day: localDayKey(now, env.APP_TIMEZONE) });
  }

  /** Lần đầu mọi chương của khoá đều thuộc. */
  courseMastered(
    tx: Prisma.TransactionClient,
    userId: string,
    courseId: string,
    now: Date,
  ): Promise<boolean> {
    return this.bonus(
      tx,
      { userId, source: 'COURSE_MASTERED', refId: courseId, amount: COURSE_MASTERED_XP },
      now,
    );
  }

  /** Khoá tư vấn chung cho XP, tim và quà của một người dùng; nhả khi transaction kết thúc. */
  async lock(tx: Prisma.TransactionClient, userId: string): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'xp:' + userId}))`;
  }

  private async write(
    tx: Prisma.TransactionClient,
    e: { userId: string; source: string; refId: string; day: string; amount: number },
  ): Promise<boolean> {
    const { count } = await tx.xpEvent.createMany({
      data: [
        {
          id: newId(),
          userId: e.userId,
          source: e.source,
          refId: e.refId,
          day: e.day,
          amount: e.amount,
        },
      ],
      skipDuplicates: true,
    });
    return count > 0;
  }

  async summary(userId: string, now = new Date()): Promise<XpSummary> {
    const today = localDayKey(now, env.APP_TIMEZONE);
    const [day, week, total] = await Promise.all([
      this.prisma.client.xpEvent.aggregate({
        where: { userId, day: today },
        _sum: { amount: true },
      }),
      this.prisma.client.xpEvent.aggregate({
        where: { userId, day: { gte: weekStartKey(today) } },
        _sum: { amount: true },
      }),
      this.prisma.client.xpEvent.aggregate({ where: { userId }, _sum: { amount: true } }),
    ]);
    return {
      xpToday: day._sum.amount ?? 0,
      xpThisWeek: week._sum.amount ?? 0,
      xpTotal: total._sum.amount ?? 0,
      dailyXpCap: DAILY_XP_CAP,
    };
  }
}
