import { Injectable } from '@nestjs/common';
import type { ChestReward, GameState } from '@learn/contracts';
import type { Prisma } from '@learn/db';
import { localDayKey } from '../../../core/day-key';
import { ApiError } from '../../../core/exceptions/errors';
import { MAX_FREEZES } from '../../../core/srs/streak';
import { studyByDay } from '../../../core/study-time';
import { env } from '../../../environment';
import { PrismaService } from '../../../infra/services';
import { readableCourseWhere } from '../../courses/infrastructure/repositories/course.repository';
import { BOOST_MS, chestReward, heartsAt, MAX_HEARTS, questsFor } from './game-rules';
import { XpService } from './xp.service';

const DEFAULT_GOAL = 10;
/** Một ngày địa phương nằm gọn trong 26 giờ gần nhất. */
const DAY_WINDOW_MS = 26 * 3_600_000;
const FULL_XP = 20;

/** Tim, nhiệm vụ ngày và rương (spec §4 4.2–4.4). Mọi phần thưởng do server quyết. */
@Injectable()
export class GameService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly xp: XpService,
  ) {}

  async state(userId: string, now = new Date()): Promise<GameState> {
    const today = localDayKey(now, env.APP_TIMEZONE);
    const [row, quests, claimed, month] = await Promise.all([
      this.prisma.client.gameState.findUnique({ where: { userId } }),
      this.questsToday(userId, now),
      this.prisma.client.xpEvent.findMany({
        where: { userId, source: 'QUEST', day: today },
        select: { refId: true },
      }),
      this.prisma.client.xpEvent.count({
        where: { userId, source: 'QUEST', day: { gte: `${today.slice(0, 7)}-01` } },
      }),
    ]);
    const h = heartsAt(row, now);
    const done = new Set(claimed.map((c) => c.refId));
    return {
      hearts: h.hearts,
      maxHearts: MAX_HEARTS,
      nextHeartAt: h.nextHeartAt?.toISOString() ?? null,
      boostUntil:
        h.hearts > 0 && row?.boostUntil && row.boostUntil > now
          ? row.boostUntil.toISOString()
          : null,
      quests: quests.map((q) => ({ ...q, claimed: done.has(q.code) })),
      questsThisMonth: month,
    };
  }

  /** Nhận thưởng một nhiệm vụ đã xong; nhận lại thì không cộng thêm. */
  async claimQuest(userId: string, code: string, now = new Date()): Promise<GameState> {
    const quest = (await this.questsToday(userId, now)).find((q) => q.code === code);
    if (!quest) throw ApiError.notFound('Không có nhiệm vụ này hôm nay.');
    if (quest.progress < quest.target) throw ApiError.conflict('Nhiệm vụ chưa hoàn thành.');
    await this.prisma.client.$transaction((tx) =>
      this.xp.bonus(tx, { userId, source: 'QUEST', refId: code, amount: quest.xp }, now),
    );
    return this.state(userId, now);
  }

  /** Mở rương cuối chương: mọi bài của chương đã xong và còn tim. Mở lại trả đúng quà cũ. */
  async openChest(userId: string, unitId: string, now = new Date()): Promise<ChestReward> {
    const unit = await this.prisma.client.unit.findFirst({
      where: { id: unitId, status: 'READY', course: readableCourseWhere(userId) },
      select: { lessons: { where: { deletedAt: null }, select: { id: true } } },
    });
    if (!unit) throw ApiError.notFound('Không tìm thấy chương.');
    const ids = unit.lessons.map((l) => l.id);
    const completed = await this.prisma.client.learningProgress.count({
      where: { userId, lessonId: { in: ids }, status: 'COMPLETED' },
    });
    if (ids.length === 0 || completed < ids.length)
      throw ApiError.conflict('Hoàn thành mọi bài của chương để mở rương.');

    return this.prisma.client.$transaction(async (tx) => {
      await this.xp.lock(tx, userId);
      const opened = await tx.xpEvent.findFirst({
        where: { userId, source: 'CHEST', refId: unitId },
        select: { amount: true },
      });
      const reward = chestReward(userId, unitId);
      if (opened) return opened.amount > 0 ? { kind: 'XP', xp: opened.amount } : reward;

      const row = await tx.gameState.findUnique({ where: { userId } });
      const h = heartsAt(row, now);
      if (h.hearts === 0) throw ApiError.conflict('Cần ít nhất 1 tim để mở rương.');

      let given: ChestReward = reward;
      if (reward.kind === 'FREEZE') {
        const streak = await tx.streakState.findUnique({ where: { userId } });
        if ((streak?.freezesAvailable ?? 0) >= MAX_FREEZES) given = { kind: 'XP', xp: FULL_XP };
        else
          await tx.streakState.upsert({
            where: { userId },
            create: { userId, freezesAvailable: 1 },
            update: { freezesAvailable: { increment: 1 } },
          });
      }
      if (reward.kind === 'BOOST') {
        const boostUntil = new Date(now.getTime() + BOOST_MS);
        await tx.gameState.upsert({
          where: { userId },
          create: { userId, heartsAt: now, boostUntil },
          update: { boostUntil },
        });
      }
      await this.xp.bonus(
        tx,
        { userId, source: 'CHEST', refId: unitId, amount: given.kind === 'XP' ? given.xp : 0 },
        now,
      );
      return given;
    });
  }

  /** Cộng/trừ tim trong transaction của hành động học. */
  async changeHearts(
    tx: Prisma.TransactionClient,
    userId: string,
    delta: number,
    now = new Date(),
  ): Promise<void> {
    if (delta === 0) return;
    await this.xp.lock(tx, userId);
    const row = await tx.gameState.findUnique({ where: { userId } });
    const h = heartsAt(row, now);
    const hearts = Math.max(0, Math.min(MAX_HEARTS, h.hearts + delta));
    if (!row && hearts === MAX_HEARTS) return;
    // Đang đầy mà mất tim thì đồng hồ hồi bắt đầu từ bây giờ (`since` = now khi đầy).
    const data = { hearts, heartsAt: h.since };
    await tx.gameState.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  }

  private async questsToday(userId: string, now: Date) {
    const tz = env.APP_TIMEZONE;
    const today = localDayKey(now, tz);
    const since = new Date(now.getTime() - DAY_WINDOW_MS);
    const [study, subs, prefs] = await Promise.all([
      studyByDay(this.prisma.client, userId, since, tz),
      this.prisma.client.submission.findMany({
        where: { userId, createdAt: { gte: since } },
        select: {
          createdAt: true,
          score: true,
          exercise: { select: { passScore: true } },
          _count: { select: { answers: { where: { isCorrect: true } } } },
        },
      }),
      this.prisma.client.userPrefs.findUnique({ where: { userId } }),
    ]);
    const mine = subs.filter((s) => localDayKey(s.createdAt, tz) === today);
    const day = study.get(today);
    return questsFor(userId, today, {
      passed: mine.filter((s) => s.score >= s.exercise.passScore).length,
      correct: mine.reduce((sum, s) => sum + s._count.answers, 0),
      reviews: day?.reviews ?? 0,
      minutes: day?.minutes ?? 0,
      goalMinutes: prefs?.dailyGoalMinutes ?? DEFAULT_GOAL,
    });
  }
}
