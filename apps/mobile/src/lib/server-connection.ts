import { useSyncExternalStore } from 'react';

/** 0: lỗi mạng; 502–504: cổng còn đó nhưng API không chạy. 500 là máy chủ vẫn trả lời, chỉ yêu cầu này hỏng. */
export const isUnreachableStatus = (status: number) => [0, 502, 503, 504].includes(status);

let disconnected = false;
const listeners = new Set<() => void>();
export function setServerDisconnected(value: boolean) {
  if (value === disconnected) return;
  disconnected = value;
  listeners.forEach((listener) => listener());
}
export const isServerDisconnected = () => disconnected;
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
export function useServerDisconnected() {
  return useSyncExternalStore(subscribe, isServerDisconnected, () => false);
}
