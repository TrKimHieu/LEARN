import { tr } from '@/i18n';
/**
 * Giới hạn chữ khi tạo/sửa thẻ trên mobile: vừa khung thẻ lật cao cố định (`FLIP_CARD_HEIGHT`), chặt hơn
 * server (mặt trước 500, mặt sau 1000). Thẻ cũ hoặc thẻ AI dài hơn vẫn hiện, chỉ bị cắt "…" trên thẻ.
 * Tên bộ thẻ theo đúng giới hạn server.
 */
export const CARD_LIMITS = { title: 100, front: 200, back: 300 } as const;

export function sideError(front: string, back: string): string | null {
  if (!front.trim() || !back.trim()) return tr('Mặt trước và mặt sau không được để trống.');
  if (front.length > CARD_LIMITS.front) return tr('Mặt trước tối đa {0} ký tự.', CARD_LIMITS.front);
  if (back.length > CARD_LIMITS.back) return tr('Mặt sau tối đa {0} ký tự.', CARD_LIMITS.back);
  return null;
}

/** Gợi ý dưới ô nhập, ví dụ "12/200 ký tự". */
export function counter(text: string, max: number): string {
  return tr('{0}/{1} ký tự', text.length, max);
}
