import { notificationText } from '../notification-text';

it('thông báo AI nói rõ khoá nào', () => {
  const payload = { kind: 'COURSE' as const, status: 'SUCCEEDED' as const, courseId: 'c1', deckId: null };
  expect(notificationText('AI_JOB_FINISHED', payload, 'Git cơ bản').text).toBe(
    'Khoá học "Git cơ bản" đã sẵn sàng.',
  );
  expect(notificationText('AI_JOB_FINISHED', payload).text).toBe('Khoá học AI tạo đã sẵn sàng.');
});
