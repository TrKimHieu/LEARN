/** Không chạm màn hình quá ngần này thì coi như đã bỏ máy đó. */
export const IDLE_MS = 5 * 60_000;

/**
 * Đồng hồ đọc bài: `touch` mỗi lần người học chạm màn hình; `stop` trả số mili-giây đã đọc.
 * shortcut: nghe đọc to quá 5 phút không chạm thì phần dư không được tính; cần thì gọi `touch` theo tiến độ đọc.
 */
export function readingClock() {
  let last: number | null = null;
  let total = 0;
  const touch = (now: number) => {
    if (last === null) return;
    total += Math.min(Math.max(0, now - last), IDLE_MS);
    last = now;
  };
  return {
    start(now: number) {
      if (last === null) last = now;
    },
    touch,
    stop(now: number): number {
      touch(now);
      const read = total;
      last = null;
      total = 0;
      return read;
    },
  };
}
