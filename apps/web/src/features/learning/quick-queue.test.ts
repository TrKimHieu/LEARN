import { describe, expect, it } from 'vitest';
import type { SubmitExerciseInput } from '@learn/contracts';
import {
  canCheck,
  isCheckpoint,
  optionMarks,
  currentQuestion,
  isFinished,
  progress,
  recordCheck,
  startQuick,
  submissionAnswers,
} from './quick-queue';

type Answer = SubmitExerciseInput['answers'][number];

const short = (questionId: string, text: string): Answer => ({
  type: 'SHORT_ANSWER',
  questionId,
  text,
});

describe('quick-queue', () => {
  it('start is fresh', () => {
    const s = startQuick(['a', 'b']);
    expect(currentQuestion(s)).toBe('a');
    expect(s.firstAnswers).toEqual({});
    expect(s.streak).toBe(0);
  });

  it('correct answers advance and build a streak', () => {
    let s = startQuick(['a', 'b']);
    s = recordCheck(s, short('a', 'x'), true);
    s = recordCheck(s, short('b', 'y'), true);
    expect(isFinished(s)).toBe(true);
    expect(s.bestStreak).toBe(2);
  });

  it('wrong answer goes to the end once', () => {
    let s = startQuick(['a', 'b']);
    const wrong = short('a', 'no');
    s = recordCheck(s, wrong, false);
    expect(currentQuestion(s)).toBe('b');
    s = recordCheck(s, short('b', 'y'), true);
    expect(currentQuestion(s)).toBe('a');
    s = recordCheck(s, short('a', 'yes'), true);
    expect(isFinished(s)).toBe(true);
    expect(s.firstAnswers.a).toEqual(wrong);
  });

  it('requeues a wrong question only once', () => {
    let s = startQuick(['a']);
    s = recordCheck(s, short('a', '1'), false);
    s = recordCheck(s, short('a', '2'), false);
    expect(isFinished(s)).toBe(true);
    expect(s.checked).toBe(2);
    expect(s.streak).toBe(0);
  });

  it('first answer is what gets submitted', () => {
    let s = startQuick(['a']);
    const wrong = short('a', 'no');
    s = recordCheck(s, wrong, false);
    s = recordCheck(s, short('a', 'yes'), true);
    expect(submissionAnswers(s)).toEqual([wrong]);
  });

  it('ignores blank text answers', () => {
    expect(canCheck(short('a', '  '))).toBe(false);
    expect(canCheck(undefined)).toBe(false);
    expect(canCheck(short('a', 'x'))).toBe(true);
  });

  it('progress counts requeued questions', () => {
    const s = recordCheck(startQuick(['a', 'b']), short('a', 'no'), false);
    expect(progress(s)).toEqual({ done: 1, total: 3 });
  });

  it('đếm câu đã sửa đúng ở lượt làm lại', () => {
    let s = startQuick(['a', 'b']);
    s = recordCheck(s, short('a', 'x'), false);
    s = recordCheck(s, short('b', 'y'), false);
    s = recordCheck(s, short('a', 'ok'), true);
    s = recordCheck(s, short('b', 'no'), false);
    expect(s.fixed).toEqual(['a']);
    expect(isFinished(s)).toBe(true);
  });
});

describe('optionMarks', () => {
  it('trắc nghiệm sai: lựa chọn đã chọn đỏ, đáp án đúng xanh', () => {
    expect(
      optionMarks(
        { type: 'MULTIPLE_CHOICE', questionId: 'q', optionId: 'o1' },
        { optionId: 'o2' },
        false,
      ),
    ).toEqual({ o1: 'bad', o2: 'ok' });
  });
  it('đúng/sai đúng: chỉ tô xanh lựa chọn', () => {
    expect(
      optionMarks({ type: 'TRUE_FALSE', questionId: 'q', value: true }, { value: true }, true),
    ).toEqual({
      true: 'ok',
    });
  });
  it('câu tự luận: không tô', () => {
    expect(optionMarks(short('q', 'x'), { acceptable: ['y'] }, false)).toEqual({});
  });
});

describe('isCheckpoint', () => {
  it('nghỉ sau mỗi 10 lượt, không nghỉ khi đã xong', () => {
    let s = startQuick(Array.from({ length: 12 }, (_, i) => `q${i}`));
    for (let i = 0; i < 9; i++) s = recordCheck(s, short(`q${i}`, 'x'), true);
    expect(isCheckpoint(s)).toBe(false);
    s = recordCheck(s, short('q9', 'x'), true);
    expect(isCheckpoint(s)).toBe(true);
    expect(s.firstCorrect).toBe(10);
    s = recordCheck(s, short('q10', 'x'), false);
    expect(s.firstCorrect).toBe(10);
  });
  it('bài ≤10 câu không có chặng nghỉ', () => {
    let s = startQuick(['a']);
    s = recordCheck(s, short('a', 'x'), true);
    expect(isCheckpoint(s)).toBe(false);
  });
});

describe('canCheck dạng mới', () => {
  it('MATCHING rỗng hoặc ORDERING rỗng thì chưa kiểm được', () => {
    expect(canCheck({ type: 'MATCHING', questionId: 'q', pairs: [] })).toBe(false);
    expect(canCheck({ type: 'ORDERING', questionId: 'q', order: [] })).toBe(false);
    expect(
      canCheck({ type: 'MATCHING', questionId: 'q', pairs: [{ left: 'a', right: 'b' }] }),
    ).toBe(true);
  });
});
