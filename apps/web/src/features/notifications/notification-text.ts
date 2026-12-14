import type {
  AiJobFinishedPayload,
  CourseNotificationPayload,
  NotificationPayload,
  NotificationType,
  ReviewDuePayload,
} from '@learn/contracts';

/** Câu hiển thị và nơi mở khi bấm một thông báo. */
export function notificationText(
  type: NotificationType,
  payload: NotificationPayload,
): { text: string; href: string | null } {
  switch (type) {
    case 'COURSE_SHARED': {
      const p = payload as CourseNotificationPayload;
      return {
        text: `${p.actorName} đã chia sẻ khoá học "${p.courseTitle}" với bạn.`,
        href: `/courses/${p.courseId}`,
      };
    }
    case 'COURSE_DELETED': {
      const p = payload as CourseNotificationPayload;
      return { text: `${p.actorName} đã xoá khoá học "${p.courseTitle}".`, href: null };
    }
    case 'COURSE_ACCESS_REMOVED': {
      const p = payload as CourseNotificationPayload;
      return { text: `Bạn không còn truy cập khoá học "${p.courseTitle}".`, href: null };
    }
    case 'AI_JOB_FINISHED': {
      const p = payload as AiJobFinishedPayload;
      const ok = p.status === 'SUCCEEDED';
      if (p.kind === 'FLASHCARDS') {
        return {
          text: ok
            ? 'Thẻ ghi nhớ AI tạo đã sẵn sàng để duyệt.'
            : 'Tạo thẻ ghi nhớ bằng AI không thành công.',
          href: ok ? '/decks/drafts' : p.deckId ? `/decks/${p.deckId}` : null,
        };
      }
      return {
        text: ok ? 'Khoá học AI tạo đã sẵn sàng.' : 'Tạo khoá học bằng AI không thành công.',
        href: p.courseId ? `/courses/${p.courseId}` : null,
      };
    }
    case 'REVIEW_DUE': {
      const p = payload as ReviewDuePayload;
      return { text: `Có ${p.dueCount} thẻ đến hạn ôn hôm nay.`, href: '/review' };
    }
  }
}
