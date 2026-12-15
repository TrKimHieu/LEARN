import type { IconName } from '@/components/ui/icon';

/**
 * Thanh tab G7: Học · Ôn · Thẻ · Tôi (docs/superpowers/specs/2026-12-15-g7-mobile-ia-redesign-design.md).
 * Tên file tab giữ như cũ để không đổi URL.
 */
export const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Học', icon: 'home' },
  { name: 'practice', title: 'Ôn', icon: 'target' },
  { name: 'decks', title: 'Thẻ', icon: 'list' },
  { name: 'progress', title: 'Tôi', icon: 'user' },
];

/** Route trong nhóm (tabs) nhưng ẩn khỏi thanh tab. */
export const HIDDEN_TABS: readonly string[] = [];
