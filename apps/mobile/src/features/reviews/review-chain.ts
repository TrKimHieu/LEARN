import { router, type Href } from 'expo-router';
import { tr } from '@/i18n';

/** Ba phần của "Ôn ngay" (G7 §5.4), theo thứ tự chạy. */
export type ReviewStep = 'mistakes' | 'due' | 'cards';

const ORDER: readonly ReviewStep[] = ['mistakes', 'due', 'cards'];
const PATH: Record<ReviewStep, '/mistakes' | '/review' | '/deck-review'> = {
  mistakes: '/mistakes',
  due: '/review',
  cards: '/deck-review',
};

/** Các phần cần chạy hôm nay: lỗi sai → câu đến hạn → thẻ, bỏ phần không có mục nào. */
export function reviewChain(c: { mistakes: number; due: number; cards: number }): ReviewStep[] {
  const n: Record<ReviewStep, number> = { mistakes: c.mistakes, due: c.due, cards: c.cards };
  return ORDER.filter((s) => n[s] > 0);
}

/** Màn của một phần; các phần còn lại đi kèm trong `?then=` để màn đó nối tiếp. */
export function stepHref(step: ReviewStep, rest: readonly ReviewStep[]): Href {
  return { pathname: PATH[step], params: rest.length ? { then: rest.join(',') } : {} };
}

/** Đọc `?then=` của màn hiện tại: màn kế tiếp của chuỗi, hoặc `null` khi đã hết. */
export function nextReviewHref(then: string | undefined): Href | null {
  const steps = (then ?? '').split(',').filter((s): s is ReviewStep => s in PATH);
  const [first, ...rest] = steps;
  return first ? stepHref(first, rest) : null;
}

/** Nút cuối phiên ôn: còn phần sau thì "Tiếp tục ôn" (thay màn), không thì giữ nút cũ. */
export function finishAction(
  next: Href | null,
  fallback: { label: string; onPress: () => void },
  replace: (href: Href) => void = router.replace,
): { label: string; onPress: () => void } {
  return next ? { label: tr('Tiếp tục ôn'), onPress: () => replace(next) } : fallback;
}
