import { tr } from '@/i18n';
/** Trạng thái nút bài trên lộ trình (spec G6 "Hệ thiết kế"). */
export type NodeKind = 'mastered' | 'faded' | 'cracked' | 'next' | 'new';

// Khớp MASTERED_STRENGTH / CRACKED_STRENGTH ở apps/api/src/core/srs/mastery.ts.
const MASTERED = 0.8;
const CRACKED = 0.5;

/** `strength` null = chưa luyện. Bài kế tiếp luôn được làm nổi bật. */
export function nodeKind(strength: number | null, isNext: boolean): NodeKind {
  if (isNext) return 'next';
  if (strength === null) return 'new';
  if (strength >= MASTERED) return 'mastered';
  return strength >= CRACKED ? 'faded' : 'cracked';
}

const SUFFIX: Record<NodeKind, string> = {
  mastered: tr('đã thuộc'),
  faded: tr('đang mờ dần'),
  cracked: tr('cần ôn lại'),
  next: tr('bài tiếp theo'),
  new: tr('chưa học'),
};

/** Nhãn cho trình đọc màn hình — trạng thái không chỉ nằm ở màu. */
export function nodeLabel(position: number, title: string, kind: NodeKind): string {
  return tr('Bài {0}: {1}, {2}', position, title, SUFFIX[kind]);
}
