import type { IconName } from '@/components/ui/icon';

/**
 * Thanh tab G6 (docs/superpowers/specs/2026-12-20-g6-mobile-ui-design.md, "Điều hướng", đã duyệt).
 * Tên file tab giữ như cũ để không đổi URL; "Tạo" mở bảng chọn, không phải một màn.
 */
export const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Học', icon: 'home' },
  { name: 'practice', title: 'Ôn tập', icon: 'target' },
  { name: 'create', title: 'Tạo', icon: 'plus' },
  { name: 'decks', title: 'Thẻ', icon: 'list' },
  { name: 'progress', title: 'Tôi', icon: 'user' },
];

/** Vẫn là route (link từ màn Học, phiên ôn), chỉ ẩn khỏi thanh tab. */
export const HIDDEN_TABS: readonly string[] = ['courses'];
