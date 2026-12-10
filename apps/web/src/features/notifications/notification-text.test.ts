import { describe, expect, it } from 'vitest';
import { notificationText } from './notification-text';

const payload = { courseId: 'c1', courseTitle: 'Khoá A', actorName: 'Lan' };

describe('notificationText', () => {
  it('được chia sẻ: mở khoá học', () => {
    expect(notificationText('COURSE_SHARED', payload)).toEqual({
      text: 'Lan đã chia sẻ khoá học "Khoá A" với bạn.',
      href: '/courses/c1',
    });
  });
  it('khoá bị xoá / bị gỡ quyền: không có link', () => {
    expect(notificationText('COURSE_DELETED', payload)).toEqual({
      text: 'Lan đã xoá khoá học "Khoá A".',
      href: null,
    });
    expect(notificationText('COURSE_ACCESS_REMOVED', payload).href).toBeNull();
  });
});
