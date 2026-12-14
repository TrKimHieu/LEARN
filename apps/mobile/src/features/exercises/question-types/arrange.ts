import type { Question } from '../answers';

type Pair = { left: string; right: string };
type Payloads = {
  left: { left: string[]; right: string[] };
  steps: { steps: string[] };
  bank: { bank: string[] };
};

/** Payload công khai của dạng mới; sai dạng hoặc thiếu (dữ liệu cũ, mock) thì null. */
export function payloadOf<K extends keyof Payloads>(q: Question, key: K): Payloads[K] | null {
  const p = (q as { payload?: unknown }).payload;
  return p && typeof p === 'object' && key in p ? (p as Payloads[K]) : null;
}

/** Đổi chỗ phần tử `i` với phần tử kề theo `dir`; ở biên thì giữ nguyên. */
export function moveItem<T>(list: readonly T[], i: number, dir: -1 | 1): T[] {
  const j = i + dir;
  if (j < 0 || j >= list.length) return [...list];
  const out = [...list];
  [out[i], out[j]] = [out[j] as T, out[i] as T];
  return out;
}

/** Gán vế phải cho một vế trái; kết quả xếp theo thứ tự `left`. */
export function setPair(
  pairs: readonly Pair[],
  left: readonly string[],
  l: string,
  r: string,
): Pair[] {
  const map = new Map(pairs.map((p) => [p.left, p.right]));
  map.set(l, r);
  return left.filter((x) => map.has(x)).map((x) => ({ left: x, right: map.get(x) as string }));
}
