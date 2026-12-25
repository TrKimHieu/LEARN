import type {
  AiJobFinishedPayload,
  CourseNotificationPayload,
  NotificationPayload,
  NotificationType,
  ReviewDuePayload,
} from '@/contracts';
import { routes } from '@/lib/routes';
import type { Href } from 'expo-router';
import { tr } from '@/i18n';

/** Câu hiển thị và nơi mở khi bấm một thông báo. */
export function notificationText(
  type: NotificationType,
  payload: NotificationPayload,
  /** Tên khoá (hoặc bộ thẻ) của việc AI, tra từ danh sách trên máy. */
  name?: string,
): { text: string; href: Href | null } {
  switch (type) {
    case 'COURSE_SHARED': {
      const p = payload as CourseNotificationPayload;
      return {
        text: tr('{0} đã chia sẻ khoá học "{1}" với bạn.', p.actorName, p.courseTitle),
        href: routes.course(p.courseId),
      };
    }
    case 'COURSE_DELETED': {
      const p = payload as CourseNotificationPayload;
      return { text: tr('{0} đã xoá khoá học "{1}".', p.actorName, p.courseTitle), href: null };
    }
    case 'COURSE_ACCESS_REMOVED': {
      const p = payload as CourseNotificationPayload;
      return { text: tr('Bạn không còn truy cập khoá học "{0}".', p.courseTitle), href: null };
    }
    case 'AI_JOB_FINISHED': {
      const p = payload as AiJobFinishedPayload;
      const ok = p.status === 'SUCCEEDED';
      if (p.kind === 'FLASHCARDS') {
        return {
          text: ok
            ? name
              ? tr('Thẻ ghi nhớ AI tạo cho "{0}" đã sẵn sàng để duyệt.', name)
              : tr('Thẻ ghi nhớ AI tạo đã sẵn sàng để duyệt.')
            : tr('Tạo thẻ ghi nhớ bằng AI không thành công.'),
          href: ok ? routes.drafts() : p.deckId ? routes.deck(p.deckId) : null,
        };
      }
      return {
        text: name
          ? ok
            ? tr('Khoá học "{0}" đã sẵn sàng.', name)
            : tr('Tạo khoá học "{0}" bằng AI không thành công.', name)
          : ok
            ? tr('Khoá học AI tạo đã sẵn sàng.')
            : tr('Tạo khoá học bằng AI không thành công.'),
        href: p.courseId ? routes.course(p.courseId) : null,
      };
    }
    case 'REVIEW_DUE': {
      const p = payload as ReviewDuePayload;
      return { text: tr('Có {0} thẻ đến hạn ôn hôm nay.', p.dueCount), href: routes.deckReview() };
    }
  }
}
