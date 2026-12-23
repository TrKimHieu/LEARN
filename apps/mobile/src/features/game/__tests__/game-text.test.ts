import { heartLines, rewardText } from '../game-text';

const base = {
  hearts: 5,
  maxHearts: 5,
  nextHeartAt: null,
  boostUntil: null,
  quests: [],
  questsThisMonth: 0,
};

it('nói rõ hết tim vẫn học được và giờ hồi tim', () => {
  expect(heartLines(base)).toHaveLength(1);
  const at = new Date(2026, 11, 24, 9, 5).toISOString();
  const lines = heartLines({ ...base, hearts: 0, nextHeartAt: at });
  expect(lines[0]).toMatch(/vẫn học được/);
  expect(lines[1]).toBe('Hồi 1 tim lúc 09:05.');
});

it('tên quà trong rương', () => {
  expect(rewardText({ kind: 'XP', xp: 15 })).toBe('+15 XP');
  expect(rewardText({ kind: 'FREEZE', xp: 0 })).toMatch(/ngày nghỉ/);
  expect(rewardText({ kind: 'BOOST', xp: 0 })).toMatch(/nhân đôi/);
});
