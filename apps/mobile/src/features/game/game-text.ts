import type { ChestReward, GameState } from '@learn/contracts';

export function rewardText(r: ChestReward): string {
  if (r.kind === 'XP') return `+${r.xp} XP`;
  if (r.kind === 'FREEZE') return '1 ngày nghỉ, giữ nguyên chuỗi';
  return 'XP nhân đôi trong 10 phút';
}

const clock = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** Các dòng trong bảng Tim: hậu quả khi hết tim và lúc hồi tim kế tiếp. */
export function heartLines(g: GameState): string[] {
  return [
    g.hearts === 0
      ? 'Hết tim: vẫn học được, XP giảm một nửa và chưa mở được rương.'
      : 'Mỗi câu sai mất 1 tim. Hết tim vẫn học được, chỉ giảm nửa XP.',
    ...(g.nextHeartAt ? [`Hồi 1 tim lúc ${clock(g.nextHeartAt)}.`] : []),
    ...(g.boostUntil ? [`XP nhân đôi tới ${clock(g.boostUntil)}.`] : []),
  ];
}
