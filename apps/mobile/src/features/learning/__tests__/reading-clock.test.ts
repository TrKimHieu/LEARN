import { IDLE_MS, readingClock } from '../reading-clock';

it('cộng thời gian từ lúc mở tới lúc rời, xong thì về 0', () => {
  const c = readingClock();
  c.start(0);
  c.touch(60_000);
  expect(c.stop(90_000)).toBe(90_000);
  expect(c.stop(200_000)).toBe(0);
});

it('bỏ máy đó không chạm: chỉ tính tới ngưỡng nghỉ', () => {
  const c = readingClock();
  c.start(0);
  expect(c.stop(IDLE_MS * 10)).toBe(IDLE_MS);
});

it('mở lại khi đang chạy không làm mất phần đã đọc', () => {
  const c = readingClock();
  c.start(0);
  c.start(30_000);
  expect(c.stop(40_000)).toBe(40_000);
});
