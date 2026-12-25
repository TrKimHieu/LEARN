import { describe, it, expect } from 'vitest';
import { normalize, gradeAnswer, sourceOf } from '../exercises.service';
import type { SubmitExerciseInput } from '@learn/contracts';

describe('normalize (chuẩn hoá tiếng Việt)', () => {
  it('bỏ dấu tiếng Việt, hạ chữ thường', () => {
    expect(normalize('Nói Tiếng Việt Không Dấu')).toBe('noi tieng viet khong dau');
  });

  it('gộp khoảng trắng và trim', () => {
    expect(normalize('  một   hai  ba ')).toBe('mot hai ba');
  });

  it('bỏ dấu câu cuối câu', () => {
    expect(normalize('Có đúng không?')).toBe('co dung khong');
    expect(normalize('Dấu chấm.')).toBe('dau cham');
  });

  it('chuẩn hoá chữ đặc trưng (đ → d, ộ → o)', () => {
    expect(normalize('độc lập')).toBe('doc lap');
  });
});

describe('gradeAnswer', () => {
  const mcQuestion = {
    id: 'q1',
    type: 'MULTIPLE_CHOICE',
    correctAnswer: {},
    options: [
      { id: 'a', isCorrect: true },
      { id: 'b', isCorrect: false },
      { id: 'c', isCorrect: false },
      { id: 'd', isCorrect: false },
    ],
  };

  it('chấm đúng MULTIPLE_CHOICE khi chọn đáp án đúng', () => {
    const answer: SubmitExerciseInput['answers'][number] = {
      questionId: 'q1',
      type: 'MULTIPLE_CHOICE',
      optionId: 'a',
    };
    expect(gradeAnswer(mcQuestion, answer).isCorrect).toBe(true);
  });

  it('chặn MULTIPLE_CHOICE khi chọn đáp án sai', () => {
    const answer: SubmitExerciseInput['answers'][number] = {
      questionId: 'q1',
      type: 'MULTIPLE_CHOICE',
      optionId: 'b',
    };
    expect(gradeAnswer(mcQuestion, answer).isCorrect).toBe(false);
  });

  it('chặn sai type khi gửi SHORT_ANSWER cho câu MULTIPLE_CHOICE', () => {
    const answer: SubmitExerciseInput['answers'][number] = {
      questionId: 'q1',
      type: 'SHORT_ANSWER',
      text: 'a',
    };
    expect(gradeAnswer(mcQuestion, answer).isCorrect).toBe(false);
  });

  it('chấm đúng TRUE_FALSE', () => {
    const tfQuestion = {
      id: 'q2',
      type: 'TRUE_FALSE',
      correctAnswer: { value: true },
      options: [],
    };
    const yes: SubmitExerciseInput['answers'][number] = {
      questionId: 'q2',
      type: 'TRUE_FALSE',
      value: true,
    };
    const no: SubmitExerciseInput['answers'][number] = {
      questionId: 'q2',
      type: 'TRUE_FALSE',
      value: false,
    };
    expect(gradeAnswer(tfQuestion, yes).isCorrect).toBe(true);
    expect(gradeAnswer(tfQuestion, no).isCorrect).toBe(false);
  });

  it('chấm đúng SHORT_ANSWER theo danh sách đáp án chấp nhận, kể cả có dấu', () => {
    const saQuestion = {
      id: 'q3',
      type: 'SHORT_ANSWER',
      correctAnswer: { acceptable: ['dao dong dieu hoa'] },
      options: [],
    };
    const answer: SubmitExerciseInput['answers'][number] = {
      questionId: 'q3',
      type: 'SHORT_ANSWER',
      text: 'Dao động điều hoà',
    };
    expect(gradeAnswer(saQuestion, answer).isCorrect).toBe(true);
  });

  it('SHORT_ANSWER chịu lỗi nhận giọng nhỏ nhưng không nhận câu khác hẳn', () => {
    const q = {
      id: 'q4',
      type: 'SHORT_ANSWER',
      correctAnswer: { acceptable: ['dao dong dieu hoa'] },
      options: [],
    };
    const say = (text: string): SubmitExerciseInput['answers'][number] => ({
      questionId: 'q4',
      type: 'SHORT_ANSWER',
      text,
    });
    expect(gradeAnswer(q, say('dao đông điều hao')).isCorrect).toBe(true);
    expect(gradeAnswer(q, say('dao động tắt dần')).isCorrect).toBe(false);
  });

  it('chấm đúng FILL_BLANK', () => {
    const fbQuestion = {
      id: 'q4',
      type: 'FILL_BLANK',
      correctAnswer: { acceptable: ['6', 'sáu'] },
      options: [],
    };
    const six: SubmitExerciseInput['answers'][number] = {
      questionId: 'q4',
      type: 'FILL_BLANK',
      text: '6',
    };
    const viet: SubmitExerciseInput['answers'][number] = {
      questionId: 'q4',
      type: 'FILL_BLANK',
      text: ' Sáu ',
    };
    const wrong: SubmitExerciseInput['answers'][number] = {
      questionId: 'q4',
      type: 'FILL_BLANK',
      text: '7',
    };
    expect(gradeAnswer(fbQuestion, six).isCorrect).toBe(true);
    expect(gradeAnswer(fbQuestion, viet).isCorrect).toBe(true);
    expect(gradeAnswer(fbQuestion, wrong).isCorrect).toBe(false);
  });

  it('unknown type → sai', () => {
    const unknown = { id: 'q9', type: 'VIDEO', correctAnswer: {}, options: [] };
    const answer: SubmitExerciseInput['answers'][number] = {
      questionId: 'q9',
      type: 'SHORT_ANSWER',
      text: 'x',
    };
    expect(gradeAnswer(unknown, answer).isCorrect).toBe(false);
  });
});

describe('gradeAnswer — dạng mới (G3)', () => {
  const matching = {
    id: 'm',
    type: 'MATCHING',
    options: [],
    correctAnswer: {
      pairs: [
        { left: 'Lục lạp', right: 'quang hợp' },
        { left: 'Ty thể', right: 'hô hấp' },
      ],
    },
  };
  const ordering = {
    id: 'o',
    type: 'ORDERING',
    options: [],
    correctAnswer: { order: ['a', 'b', 'c'] },
  };

  it('MATCHING đúng khi mọi cặp khớp, bất kể thứ tự gửi lên', () => {
    const ans = {
      type: 'MATCHING' as const,
      questionId: 'm',
      pairs: [
        { left: 'Ty thể', right: 'hô hấp' },
        { left: 'Lục lạp', right: 'quang hợp' },
      ],
    };
    expect(gradeAnswer(matching, ans).isCorrect).toBe(true);
  });
  it('MATCHING sai một cặp hoặc thiếu cặp là sai', () => {
    const swapped = {
      type: 'MATCHING' as const,
      questionId: 'm',
      pairs: [
        { left: 'Lục lạp', right: 'hô hấp' },
        { left: 'Ty thể', right: 'quang hợp' },
      ],
    };
    expect(gradeAnswer(matching, swapped).isCorrect).toBe(false);
    const partial = {
      type: 'MATCHING' as const,
      questionId: 'm',
      pairs: [{ left: 'Lục lạp', right: 'quang hợp' }],
    };
    expect(gradeAnswer(matching, partial).isCorrect).toBe(false);
  });
  it('ORDERING đúng chỉ khi khớp hoàn toàn', () => {
    expect(
      gradeAnswer(ordering, { type: 'ORDERING', questionId: 'o', order: ['a', 'b', 'c'] })
        .isCorrect,
    ).toBe(true);
    expect(
      gradeAnswer(ordering, { type: 'ORDERING', questionId: 'o', order: ['a', 'c', 'b'] })
        .isCorrect,
    ).toBe(false);
    expect(
      gradeAnswer(ordering, { type: 'ORDERING', questionId: 'o', order: ['a', 'b'] }).isCorrect,
    ).toBe(false);
  });
  it('sai loại câu trả lời thì sai', () => {
    expect(
      gradeAnswer(ordering, { type: 'FILL_BLANK', questionId: 'o', text: 'a' }).isCorrect,
    ).toBe(false);
  });
});

describe('sourceOf', () => {
  it('trả chunkId, trang và trích dẫn ngắn; không có chunk thì null', () => {
    expect(sourceOf({ id: 'c1', pageFrom: 3, content: 'x'.repeat(500) }, null)).toEqual({
      chunkId: 'c1',
      page: 3,
      quote: 'x'.repeat(300),
    });
    expect(sourceOf({ id: 'c1', pageFrom: 3, content: 'x' }, 'câu chứng minh')?.quote).toBe(
      'câu chứng minh',
    );
    expect(sourceOf(null, null)).toBeNull();
  });
});
