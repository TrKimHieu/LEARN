import { describe, expect, it } from 'vitest';
import type { HistoryItem } from '@learn/contracts';
import { buildQuests } from './daily-quests';

const today = '2026-12-08';
const item = (score: number, createdAt: string): HistoryItem => ({
  id: 'h1',
  courseId: 'c1',
  lessonId: 'l1',
  exerciseId: 'e1',
  passed: score >= 70,
  lessonTitle: 'Bài',
  courseTitle: 'Khóa',
  exerciseTitle: null,
  score,
  maxScore: 100,
  createdAt,
});
const base = { dueCount: 0, history: [] as HistoryItem[], xpToday: 0, today };
const quest = (qs: ReturnType<typeof buildQuests>, id: string) => qs.find((q) => q.id === id);

describe('buildQuests', () => {
  it('review chưa xong khi còn thẻ đến hạn', () => {
    expect(quest(buildQuests({ ...base, dueCount: 10 }), 'review')).toEqual({
      id: 'review',
      title: 'Ôn hết thẻ đến hạn',
      value: 0,
      target: 1,
      done: false,
      href: '/review',
    });
  });

  it('review xong khi không còn thẻ', () => {
    expect(quest(buildQuests(base), 'review')).toMatchObject({ value: 1, done: true, href: null });
  });

  it('lesson xong khi có bài hôm nay đạt từ 70 điểm', () => {
    const qs = buildQuests({ ...base, history: [item(80, '2026-12-08T09:00:00')] });
    expect(quest(qs, 'lesson')).toMatchObject({
      title: 'Hoàn thành 1 bài với điểm ≥ 70',
      value: 1,
      target: 1,
      done: true,
    });
  });

  it('lesson không tính bài hôm qua hoặc dưới 70 điểm', () => {
    const qs = buildQuests({
      ...base,
      history: [item(90, '2026-12-07T09:00:00'), item(60, '2026-12-08T09:00:00')],
    });
    expect(quest(qs, 'lesson')).toMatchObject({ value: 0, done: false });
  });

  it('xp chưa đạt', () => {
    expect(quest(buildQuests({ ...base, xpToday: 30 }), 'xp')).toMatchObject({
      title: 'Đạt 50 XP',
      value: 30,
      target: 50,
      done: false,
    });
  });

  it('xp kẹp ở mục tiêu', () => {
    expect(quest(buildQuests({ ...base, xpToday: 75 }), 'xp')).toMatchObject({ value: 50, done: true });
  });

  it('máy chủ cũ không trả XP thì không có quest xp', () => {
    expect(quest(buildQuests({ ...base, xpToday: undefined }), 'xp')).toBeUndefined();
  });
});
