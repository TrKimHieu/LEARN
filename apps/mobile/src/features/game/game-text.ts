import type { GameState } from '@learn/contracts';

const clock = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** Các dòng trong bảng Tim: hậu quả khi hết tim và lúc hồi tim kế tiếp. */
export function heartLines(g: GameState): string[] {
  return [
    g.hearts === 0
      ? 'Hết tim: vẫn học được, XP giảm một nửa.'
      : 'Mỗi câu sai mất 1 tim. Hết tim vẫn học được, chỉ giảm nửa XP.',
    ...(g.nextHeartAt ? [`Hồi 1 tim lúc ${clock(g.nextHeartAt)}.`] : []),
    ...(g.boostUntil ? [`XP nhân đôi tới ${clock(g.boostUntil)}.`] : []),
  ];
}
