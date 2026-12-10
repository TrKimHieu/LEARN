import { contentPath, holdLink } from '@/lib/deep-link';

/** Expo Router gọi trước khi mở mọi link vào app (cả lúc app đang tắt). */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  const target = contentPath(path);
  if (!target) return path;
  holdLink(target);
  return target;
}
