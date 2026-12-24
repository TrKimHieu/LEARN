import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

// Một lần hỏi cho cả app: mỗi nút bài, nút bấm tự hỏi riêng thì một màn gọi native hàng chục lần.
let reduced = false;
let started = false;
const listeners = new Set<() => void>();

function apply(v: boolean) {
  if (v === reduced) return;
  reduced = v;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!started) {
    started = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(apply)
      .catch(() => undefined);
    AccessibilityInfo.addEventListener('reduceMotionChanged', apply);
  }
  return () => void listeners.delete(listener);
}

/** Người dùng bật "Giảm chuyển động" trong cài đặt hệ thống — mọi animation trang trí phải dừng. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => reduced,
    () => reduced,
  );
}
