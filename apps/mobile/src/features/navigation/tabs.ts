import type { IconName } from '@/components/ui/icon';

/**
 * Thanh 5 tab: Học · Ôn · Khoá học · Thẻ · Tiến độ. Hồ sơ/cài đặt ở avatar đầu tab Học.
 * Tên file tab giữ như cũ để không đổi URL.
 */
export const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Học', icon: 'home' },
  { name: 'practice', title: 'Ôn', icon: 'target' },
  { name: 'decks', title: 'Thẻ', icon: 'list' },
  { name: 'progress', title: 'Tiến độ', icon: 'trend' },
];

/** Route trong nhóm (tabs) nhưng ẩn khỏi thanh tab. */
// Danh sách khoá nằm ở bảng đổi khoá của tab Học; route giữ lại cho link cũ.
export const HIDDEN_TABS: readonly string[] = ['courses'];
