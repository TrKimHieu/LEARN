import type { IconName } from '@/components/ui/icon';

/**
 * Thanh tab: Học · Khoá · Ôn · Thẻ · Tiến độ. Hồ sơ/cài đặt ở tab Hồ sơ.
 * Tên file tab giữ như cũ để không đổi URL.
 */
export const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Học', icon: 'home' },
  { name: 'courses', title: 'Khoá', icon: 'book' },
  { name: 'practice', title: 'Ôn', icon: 'target' },
  { name: 'decks', title: 'Thẻ', icon: 'layers' },
  { name: 'progress', title: 'Tiến độ', icon: 'trend' },
  { name: 'me', title: 'Hồ sơ', icon: 'user' },
];

/** Route trong nhóm (tabs) nhưng ẩn khỏi thanh tab. */
export const HIDDEN_TABS: readonly string[] = [];
