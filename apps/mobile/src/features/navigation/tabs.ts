import type { IconName } from '@/components/ui/icon';
import { tr } from '@/i18n';

/**
 * Thanh tab: Học · Khoá · Ôn · Thẻ · Tiến độ. Hồ sơ/cài đặt ở tab Hồ sơ.
 * Tên file tab giữ như cũ để không đổi URL.
 */
export const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: tr('Học'), icon: 'home' },
  { name: 'courses', title: tr('Khoá'), icon: 'book' },
  { name: 'practice', title: tr('Ôn'), icon: 'target' },
  { name: 'decks', title: tr('Thẻ'), icon: 'layers' },
  { name: 'progress', title: tr('Tiến độ'), icon: 'trend' },
  { name: 'me', title: tr('Hồ sơ'), icon: 'user' },
];

/** Route trong nhóm (tabs) nhưng ẩn khỏi thanh tab. */
export const HIDDEN_TABS: readonly string[] = [];
