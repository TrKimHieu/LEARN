'use client';

import { QuestList } from '@/features/home/quest-list';

/**
 * Cột phải "Việc hôm nay" (docs/adr/0002, spec 2026-12-08 mục 2): chỉ số + nhiệm vụ hằng ngày.
 * Lỗi thì ẩn, không làm vỡ trang.
 */
export function NextUpRail() {
  return <QuestList />;
}
