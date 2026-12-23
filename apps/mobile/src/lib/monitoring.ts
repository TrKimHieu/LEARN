import * as Sentry from '@sentry/react-native';
import { ApiClientError } from './api-client';
import { config } from './config';

/** Không có DSN (máy dev, test) thì mọi hàm ở đây không làm gì. */
const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
export const monitoringEnabled = Boolean(dsn);

const scrubText = (text: string) =>
  text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [token]')
    .replace(/eyJ[\w-]+(\.[\w-]+)*/g, '[token]')
    .replace(/(https?:\/\/[^\s?#]+)[?#]\S*/g, '$1');

/** Chỉ giữ thứ cần để điều tra: lỗi, stack, thiết bị, phiên bản. */
export function scrubEvent(event: Sentry.ErrorEvent): Sentry.ErrorEvent {
  delete event.user;
  delete event.request;
  delete event.extra;
  if (event.message) event.message = scrubText(event.message);
  for (const e of event.exception?.values ?? []) if (e.value) e.value = scrubText(e.value);
  return event;
}

/** Vết thao tác: `console` và `touch` có thể chứa chữ trên màn (câu trả lời, tên tài liệu). */
export function scrubBreadcrumb(crumb: Sentry.Breadcrumb): Sentry.Breadcrumb | null {
  if (crumb.category === 'console' || crumb.category === 'touch') return null;
  if (crumb.category === 'fetch' || crumb.category === 'xhr') {
    const { method, url, status_code } = crumb.data ?? {};
    crumb.data = { method, url: String(url).split(/[?#]/)[0], status_code };
  }
  if (crumb.message) crumb.message = scrubText(crumb.message);
  return crumb;
}

export function startMonitoring(): void {
  if (!dsn) return;
  Sentry.init({
    dsn,
    environment: config.environment,
    sendDefaultPii: false,
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  });
}

/** Lỗi đáng điều tra: máy chủ hỏng hoặc lỗi trong mã app. Mất mạng, 4xx và huỷ là chuyện thường. */
export function worthReporting(error: unknown): boolean {
  if (error instanceof ApiClientError) return error.status >= 500;
  return !(error instanceof Error && error.name === 'AbortError');
}

/** Gửi lỗi đã bắt được. Trả Event ID để tìm đúng lần lỗi trên Sentry. */
export function reportError(error: unknown, kind: string): string | null {
  if (!dsn) return null;
  const requestId = (error as { requestId?: string } | null)?.requestId;
  return Sentry.captureException(error, { tags: { kind, ...(requestId && { requestId }) } });
}

/** Làm app dừng thật để thử báo cáo crash native. */
export const crashNatively = () => Sentry.nativeCrash();
