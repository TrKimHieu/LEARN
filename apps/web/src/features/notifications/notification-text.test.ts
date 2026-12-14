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
  it('AI xong: thẻ mở màn duyệt nháp, khoá học mở khoá học', () => {
    const base = { courseId: 'c1', deckId: null };
    expect(
      notificationText('AI_JOB_FINISHED', { ...base, kind: 'FLASHCARDS', status: 'SUCCEEDED' }).href,
    ).toBe('/decks/drafts');
    expect(
      notificationText('AI_JOB_FINISHED', { ...base, kind: 'COURSE', status: 'FAILED' }),
    ).toEqual({ text: 'Tạo khoá học bằng AI không thành công.', href: '/courses/c1' });
  });
  it('nhắc ôn: mở màn ôn', () => {
    expect(notificationText('REVIEW_DUE', { day: '2026-12-14', dueCount: 5 })).toEqual({
      text: 'Có 5 thẻ đến hạn ôn hôm nay.',
      href: '/review',
    });
  });
});
