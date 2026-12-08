import { describe, expect, it } from 'vitest';
import {
  choose,
  confirmPending,
  currentCard,
  isFinished,
  progressLabel,
  reveal,
  startSession,
  undoLast,
  toSessionCard,
  gradeHint,
  queueBreakdown,
  onlyCourse,
} from './review-session';

const cards = [
  { id: 'a', front: 'Q1', back: 'A1' },
  { id: 'b', front: 'Q2', back: 'A2' },
];
const at = new Date('2026-11-13T08:00:00.000Z');
const key = () => 'key-0001-abcd';

describe('review session', () => {
  it('starts on the first card with its back hidden', () => {
    const s = startSession(cards);
    expect(currentCard(s)).toEqual(cards[0]);
    expect(s.revealed).toBe(false);
    expect(isFinished(s)).toBe(false);
    expect(progressLabel(s)).toBe('1/2');
  });

  it('refuses a grade before the card is flipped', () => {
    const s = startSession(cards);
    expect(choose(s, 'GOOD', at, key)).toBe(s);
  });

  it('records the grade with the time and a key once flipped', () => {
    const s = choose(reveal(startSession(cards)), 'HARD', at, key);
    expect(s.pending).toEqual({
      cardId: 'a',
      grade: 'HARD',
      reviewedAt: '2026-11-13T08:00:00.000Z',
      key: 'key-0001-abcd',
    });
  });

  it('keeps the same grade, time and key until the server confirms, so a retry is replayable', () => {
    const first = choose(reveal(startSession(cards)), 'GOOD', at, key);
    const again = choose(first, 'EASY', new Date(at.getTime() + 5000), () => 'other-key-xyz');
    expect(again).toBe(first);
    expect(again.pending?.grade).toBe('GOOD');
  });

  it('moves to the next card hidden after confirmation', () => {
    const graded = choose(reveal(startSession(cards)), 'GOOD', at, key);
    const next = confirmPending(graded);
    expect(currentCard(next)).toEqual(cards[1]);
    expect(next.revealed).toBe(false);
    expect(next.pending).toBeNull();
    expect(next.reviewed).toBe(1);
    expect(progressLabel(next)).toBe('2/2');
  });

  it('finishes after the last card and counts what was reviewed', () => {
    let s = startSession(cards);
    for (let i = 0; i < cards.length; i++) {
      s = confirmPending(choose(reveal(s), 'GOOD', at, key));
    }
    expect(isFinished(s)).toBe(true);
    expect(currentCard(s)).toBeNull();
    expect(s.reviewed).toBe(2);
  });

  it('ignores confirmation when nothing is pending', () => {
    const s = startSession(cards);
    expect(confirmPending(s)).toBe(s);
  });

  it('is finished at once for an empty deck', () => {
    const s = startSession([]);
    expect(isFinished(s)).toBe(true);
    expect(progressLabel(s)).toBe('0/0');
  });
});

describe('toSessionCard', () => {
  const base = {
    questionId: 'q1',
    prompt: 'Thủ đô?',
    type: 'SHORT_ANSWER',
    answerText: 'Hà Nội',
    explanation: null as string | null,
    courseId: 'c1',
    courseTitle: 'Địa lý',
    lessonId: 'l1',
    lessonTitle: 'Bài 1',
    dueAt: '2026-11-25T00:00:00.000Z',
    intervalDays: 0,
    repetitions: 0,
  };

  it('câu hỏi: mặt trước là đề, nhãn nguồn là Khoá · Bài tập · Bài', () => {
    expect(toSessionCard({ kind: 'question', ...base })).toEqual({
      kind: 'question',
      id: 'q1',
      front: 'Thủ đô?',
      back: 'Hà Nội',
      context: 'Địa lý · Bài tập · Bài 1',
      courseId: 'c1',
      lessonId: 'l1',
    });
  });

  it('câu hỏi có đủ trạng thái SM-2 thì giữ lại', () => {
    const c = toSessionCard({ kind: 'question', ...base, easeFactor: 2.5, lapses: 0 });
    expect(c.sm).toEqual({ easeFactor: 2.5, intervalDays: 0, repetitions: 0, lapses: 0 });
  });

  it('câu hỏi có giải thích thì nối sau đáp án', () => {
    const c = toSessionCard({ kind: 'question', ...base, explanation: 'Từ 1010.' });
    expect(c.back).toBe('Hà Nội\n\nTừ 1010.');
  });

  it('flashcard: ngữ cảnh là tên bộ thẻ', () => {
    const c = toSessionCard({
      kind: 'flashcard',
      id: 'f1',
      deckId: 'd1',
      deckTitle: 'Từ vựng',
      front: 'cat',
      back: 'mèo',
      dueAt: base.dueAt,
    });
    expect(c).toEqual({
      kind: 'flashcard',
      id: 'f1',
      front: 'cat',
      back: 'mèo',
      context: 'Từ vựng · Thẻ',
      deckId: 'd1',
    });
  });
});

const sm = (intervalDays: number, repetitions: number) => ({
  easeFactor: 2.5,
  intervalDays,
  repetitions,
  lapses: 0,
});

describe('gradeHint', () => {
  it('thẻ mới: Tốt và Quên đều 1 ngày', () => {
    expect(gradeHint(sm(0, 0), 'GOOD')).toBe('1 ngày');
    expect(gradeHint(sm(0, 0), 'AGAIN')).toBe('1 ngày');
  });
  it('lần lặp 2: Tốt cho 15 ngày', () => {
    expect(gradeHint(sm(6, 2), 'GOOD')).toBe('15 ngày');
  });
  it('thiếu trạng thái thì không có gợi ý', () => {
    expect(gradeHint(undefined, 'GOOD')).toBeNull();
  });
});

describe('queueBreakdown', () => {
  const f = { kind: 'flashcard' as const, id: 'f', front: '', back: '' };
  const q = { kind: 'question' as const, id: 'q', front: '', back: '' };
  it('trộn thẻ và câu bài tập', () => {
    expect(queueBreakdown([...Array(10).fill(f), q, q])).toBe('10 thẻ, 2 câu bài tập');
  });
  it('chỉ thẻ', () => {
    expect(queueBreakdown([f, f, f])).toBe('3 thẻ');
  });
  it('phiên ôn một bộ (không có kind) tính là thẻ', () => {
    expect(queueBreakdown([{ id: 'x', front: '', back: '' }])).toBe('1 thẻ');
  });
});

describe('grades trong phiên', () => {
  it('ghi lại mức đã chấm sau khi máy chủ xác nhận', () => {
    const s = confirmPending(choose(reveal(startSession([{ id: 'a', front: '', back: '' }])), 'EASY', at, key));
    expect(s.grades).toEqual(['EASY']);
  });
});

describe('kind trên lượt chấm', () => {
  it('giữ kind của thẻ để gửi đúng endpoint, kể cả khi id trùng giữa hai loại', () => {
    const mixed = [
      { kind: 'question' as const, id: 'x', front: 'Q', back: 'A' },
      { kind: 'flashcard' as const, id: 'x', front: 'F', back: 'B' },
    ];
    const first = choose(reveal(startSession(mixed)), 'GOOD', at, key);
    expect(first.pending?.kind).toBe('question');
    const second = choose(reveal(confirmPending(first)), 'GOOD', at, key);
    expect(second.pending?.kind).toBe('flashcard');
  });
});

describe('onlyCourse', () => {
  const cards = [
    { kind: 'question' as const, id: 'q1', front: '', back: '', courseId: 'c1' },
    { kind: 'question' as const, id: 'q2', front: '', back: '', courseId: 'c2' },
    { kind: 'flashcard' as const, id: 'f1', front: '', back: '', deckId: 'd1' },
    { kind: 'flashcard' as const, id: 'f2', front: '', back: '', deckId: 'd2' },
  ];
  const deckCourse = new Map<string, string | null>([['d1', 'c1'], ['d2', null]]);
  it('giữ câu hỏi và thẻ thuộc khoá', () => {
    expect(onlyCourse(cards, 'c1', deckCourse).map((c) => c.id)).toEqual(['q1', 'f1']);
  });
  it('không lọc khi không có khoá', () => {
    expect(onlyCourse(cards, null, deckCourse)).toHaveLength(4);
  });
});

describe('undoLast', () => {
  it('quay về thẻ vừa chấm, mặt sau, bỏ lượt chấm', () => {
    const cards = [
      { id: 'a', front: 'A', back: 'a' },
      { id: 'b', front: 'B', back: 'b' },
    ];
    let s = reveal(startSession(cards));
    s = confirmPending(choose(s, 'GOOD', new Date(), () => 'k'));
    const u = undoLast(s);
    expect(u.index).toBe(0);
    expect(u.reviewed).toBe(0);
    expect(u.grades).toEqual([]);
    expect(u.revealed).toBe(true);
    expect(u.pending).toBeNull();
  });
  it('chưa chấm gì thì giữ nguyên', () => {
    const s = startSession([{ id: 'a', front: 'A', back: 'a' }]);
    expect(undoLast(s)).toBe(s);
  });
});
