import { z } from 'zod';

export const questSchema = z.object({
  code: z.string(),
  title: z.string(),
  target: z.number().int(),
  progress: z.number().int(),
  xp: z.number().int(),
  claimed: z.boolean(),
});

/** Tim, XP nhân đôi và 3 nhiệm vụ hôm nay (spec §4 4.2, 4.3). Hết tim vẫn học được. */
export const gameStateSchema = z.object({
  hearts: z.number().int(),
  maxHearts: z.number().int(),
  /** Lúc hồi tim kế tiếp; null khi đã đầy. */
  nextHeartAt: z.string().nullable(),
  /** XP nhân đôi tới lúc này; null khi không có. */
  boostUntil: z.string().nullable(),
  quests: z.array(questSchema),
  /** Số nhiệm vụ đã nhận thưởng trong tháng. */
  questsThisMonth: z.number().int(),
});

/** Quà trong rương cuối chương (spec §4 4.4): cố định theo người dùng và chương. */
export const chestRewardSchema = z.object({
  kind: z.enum(['XP', 'FREEZE', 'BOOST']),
  xp: z.number().int(),
});

export type Quest = z.infer<typeof questSchema>;
export type GameState = z.infer<typeof gameStateSchema>;
export type ChestReward = z.infer<typeof chestRewardSchema>;
