import type { NotificationPayload, NotificationType } from '@learn/contracts';

/** Câu hiển thị và nơi mở khi bấm một thông báo. */
export function notificationText(
  type: NotificationType,
  p: NotificationPayload,
): { text: string; href: string | null } {
  switch (type) {
    case 'COURSE_SHARED':
      return {
        text: `${p.actorName} đã chia sẻ khoá học "${p.courseTitle}" với bạn.`,
        href: `/courses/${p.courseId}`,
      };
    case 'COURSE_DELETED':
      return { text: `${p.actorName} đã xoá khoá học "${p.courseTitle}".`, href: null };
    case 'COURSE_ACCESS_REMOVED':
      return { text: `Bạn không còn truy cập khoá học "${p.courseTitle}".`, href: null };
  }
}
