/** Ô cắm GA4 (`gtag`) do <Analytics /> nạp. Không có Measurement ID thì mọi lệnh gọi là no-op. */
export const GA_ID_PATTERN = /^G-[A-Z0-9]{4,}$/;

export type AnalyticsEvent =
  | 'sign_up'
  | 'login'
  | 'course_created'
  | 'document_uploaded'
  | 'lessons_generated'
  | 'exercise_submitted'
  | 'review_submitted';

type Gtag = (command: 'event', name: string, params?: Record<string, unknown>) => void;

/** Không gửi email, tên hay id người dùng: chỉ tên sự kiện và vài tham số thô. */
export function track(name: AnalyticsEvent, params?: Record<string, unknown>): void {
  const gtag = (globalThis as { gtag?: Gtag }).gtag;
  if (typeof gtag === 'function') gtag('event', name, params);
}
