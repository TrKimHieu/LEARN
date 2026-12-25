import { describe, expect, it } from 'vitest';
import type { LessonOutputT } from '../schemas/output';
import { locateQuote } from '../validator/quote';
import { groundQuotes, lacksCitations, validateLessonOutput } from '../validator/validate';

const SOURCE =
  '## Quang hợp\n\nQuang hợp diễn ra ở **lục lạp**.  Diệp lục hấp thụ\nánh sáng đỏ và xanh lam. Sản phẩm là glucose và oxy.';

describe('locateQuote', () => {
  it('trả đúng chữ của nguồn, kể cả dấu câu cuối', () => {
    expect(locateQuote(SOURCE, 'Sản phẩm là glucose và oxy')).toBe('Sản phẩm là glucose và oxy.');
  });
  it('khớp khi khác dấu thanh, hoa thường, khoảng trắng, xuống dòng và Markdown', () => {
    expect(locateQuote(SOURCE, 'DIEP LUC hấp thụ ánh sáng đỏ')).toBe(
      'Diệp lục hấp thụ ánh sáng đỏ',
    );
    expect(locateQuote(SOURCE, 'Quang hợp diễn ra ở lục lạp.')).toBe('Quang hợp diễn ra ở lục lạp');
  });
  it('khớp khi nguồn là NFD (chữ trích từ PDF)', () => {
    const got = locateQuote(SOURCE.normalize('NFD'), 'Diệp lục hấp thụ ánh sáng');
    expect(got?.normalize('NFC')).toBe('Diệp lục hấp thụ ánh sáng');
  });
  it('từ chối câu bịa, câu đổi một từ, câu ghép hai chỗ và câu quá ngắn', () => {
    expect(locateQuote(SOURCE, 'Quang hợp cần nước và khoáng chất')).toBeNull();
    expect(locateQuote(SOURCE, 'Sản phẩm là glucose và nitơ')).toBeNull();
    expect(locateQuote(SOURCE, 'Quang hợp diễn ra glucose và oxy')).toBeNull();
    expect(locateQuote(SOURCE, 'lục lạp')).toBeNull();
    expect(locateQuote(SOURCE, '')).toBeNull();
  });
  it('không khớp giữa chừng một từ', () => {
    expect(locateQuote('bảng tính toán học', 'ảng tính toán')).toBeNull();
  });
});

function lesson(quotes: string[]): LessonOutputT {
  return {
    title: 'Quang hợp cơ bản',
    summary: 'Tổng quan về quang hợp ở thực vật xanh.',
    contentMd: 'Quang hợp diễn ra ở lục lạp [1]. '.repeat(20),
    estimatedMinutes: 5,
    sourceChunkIds: ['c1'],
    exercises: [
      {
        title: 'Luyện tập',
        instruction: 'Làm bài.',
        difficulty: 'EASY',
        questions: quotes.map((sourceQuote, i) => ({
          type: 'FILL_BLANK' as const,
          prompt: `Câu số ${i}: quang hợp diễn ra ở ___.`,
          blankHint: 'bào quan',
          answer: 'lục lạp',
          distractors: ['ty thể', 'nhân'],
          explanation: 'Lục lạp chứa diệp lục.',
          sourceChunkId: 'c1',
          sourceQuote,
        })),
      },
    ],
  };
}
const GOOD = 'Quang hợp diễn ra ở lục lạp';
const ctx = {
  availableChunkIds: ['c1'],
  chunkContentById: new Map([['c1', SOURCE]]),
  existingLessonTitles: [],
};

describe('groundQuotes', () => {
  it('thay câu trích bằng chữ của nguồn', () => {
    const r = groundQuotes(lesson([GOOD]), ctx.chunkContentById);
    expect(r.unproven).toEqual([]);
    expect(r.lesson.exercises[0]?.questions[0]?.sourceQuote).toBe('Quang hợp diễn ra ở lục lạp');
  });
  it('câu điền khuyết mà câu trích không chứa đáp án thì không tính là chứng minh', () => {
    const r = groundQuotes(lesson(['Sản phẩm là glucose và oxy']), ctx.chunkContentById);
    expect(r.unproven).toHaveLength(1);
    expect(r.lesson.exercises).toEqual([]);
  });
});

describe('validateLessonOutput với câu trích', () => {
  it('còn lượt gọi: báo lỗi để mô hình sửa', () => {
    const r = validateLessonOutput(lesson([GOOD, 'Câu này do mô hình bịa ra']), ctx);
    expect(r).toMatchObject({ ok: false });
    if (!r.ok) expect(r.errors.join(' ')).toMatch(/Câu số 1.*sourceQuote/);
  });
  it('lượt cuối: bỏ câu không chứng minh được, giữ phần còn lại', () => {
    const r = validateLessonOutput(lesson([GOOD, 'Câu này do mô hình bịa ra']), {
      ...ctx,
      dropUnproven: true,
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.lesson.exercises.flatMap((e) => e.questions)).toHaveLength(1);
  });
  it('lượt cuối mà không câu nào chứng minh được: vẫn loại bài', () => {
    const r = validateLessonOutput(lesson(['', '']), { ...ctx, dropUnproven: true });
    expect(r.ok).toBe(false);
  });
  it('bài không trích dẫn bị hạ độ tin cậy', () => {
    const cited = validateLessonOutput(lesson([GOOD]), ctx);
    const plain = validateLessonOutput(
      { ...lesson([GOOD]), contentMd: 'Quang hợp diễn ra ở lục lạp. '.repeat(20) },
      ctx,
    );
    expect(cited).toMatchObject({ ok: true, confidence: 'HIGH' });
    expect(plain).toMatchObject({ ok: true, confidence: 'LOW' });
  });
});

describe('lacksCitations', () => {
  const long = 'Một câu khá dài về quang hợp. '.repeat(12);
  it('đoạn văn dài không có [n]', () => {
    expect(lacksCitations(`Mở đầu [1].\n\n${long}`)).toBe(true);
    expect(lacksCitations(`Mở đầu [1].\n\n${long}[2]`)).toBe(false);
  });
  it('khối mã dài không bị tính', () => {
    expect(lacksCitations(`Mở đầu [1].\n\n\`\`\`ts\n${long}\n\n${long}\n\`\`\``)).toBe(false);
  });
});
