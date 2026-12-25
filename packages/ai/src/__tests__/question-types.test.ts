import { describe, expect, it } from 'vitest';
import { MockLlmProvider } from '../llm/mock';
import { lessonPrompt, LESSON_PROMPT_VERSION } from '../prompts/lesson';
import { LessonOutput, type LessonOutputT, type QuestionOutputT } from '../schemas/output';
import {
  businessRuleViolations,
  groundingErrors,
  validateLessonOutput,
} from '../validator/validate';

const chunk =
  'Quang hợp diễn ra trong lục lạp nhờ diệp lục hấp thụ ánh sáng mặt trời để tạo đường.';

const matching: QuestionOutputT = {
  type: 'MATCHING',
  prompt: 'Nối khái niệm với mô tả đúng.',
  pairs: [
    { left: 'Lục lạp', right: 'nơi diễn ra quang hợp' },
    { left: 'Diệp lục', right: 'hấp thụ ánh sáng' },
    { left: 'Sản phẩm', right: 'tạo đường' },
  ],
  explanation: 'Theo đoạn mô tả quá trình quang hợp.',
  sourceChunkId: 'c1',
  sourceQuote: chunk,
};
const ordering: QuestionOutputT = {
  type: 'ORDERING',
  prompt: 'Sắp xếp các bước của quang hợp.',
  steps: ['Hấp thụ ánh sáng', 'Chuyển hoá năng lượng', 'Tạo đường'],
  explanation: 'Ánh sáng được hấp thụ trước rồi mới tạo đường.',
  sourceChunkId: 'c1',
  sourceQuote: chunk,
};
const fill: QuestionOutputT = {
  type: 'FILL_BLANK',
  prompt: 'Quang hợp diễn ra trong ___ của tế bào.',
  blankHint: 'bào quan',
  answer: 'lục lạp',
  distractors: ['ty thể', 'nhân'],
  explanation: 'Lục lạp chứa diệp lục, nơi xảy ra quang hợp.',
  sourceChunkId: 'c1',
  sourceQuote: chunk,
};

function lesson(questions: QuestionOutputT[]): LessonOutputT {
  return {
    title: 'Quang hợp cơ bản',
    summary: 'Tổng quan quá trình quang hợp ở thực vật xanh và vai trò của lục lạp.',
    contentMd: 'Quang hợp diễn ra trong lục lạp [1]. '.repeat(20),
    estimatedMinutes: 5,
    sourceChunkIds: ['c1'],
    exercises: [
      { title: 'Luyện tập', instruction: 'Làm hết các câu.', difficulty: 'EASY', questions },
    ],
  };
}

describe('schema dạng câu mới', () => {
  it('nhận MATCHING 3–5 cặp, ORDERING 3–7 bước, FILL_BLANK có 2–4 từ nhiễu', () => {
    expect(LessonOutput.safeParse(lesson([matching, ordering, fill])).success).toBe(true);
    const tooFew = { ...matching, pairs: matching.pairs.slice(0, 2) };
    expect(LessonOutput.safeParse(lesson([tooFew])).success).toBe(false);
    const noBank = { ...fill, distractors: ['ty thể'] };
    expect(LessonOutput.safeParse(lesson([noBank])).success).toBe(false);
  });
});

describe('luật nghiệp vụ dạng câu mới', () => {
  it('bài hợp lệ không lỗi', () => {
    expect(businessRuleViolations(lesson([matching, ordering, fill]))).toEqual([]);
  });
  it('MATCHING trùng vế, ORDERING trùng bước, từ nhiễu trùng đáp án', () => {
    const errs = businessRuleViolations(
      lesson([
        {
          ...matching,
          pairs: [...matching.pairs.slice(0, 2), { left: 'lục lạp ', right: 'khác' }],
        },
        { ...ordering, steps: ['A bước', 'A bước', 'C bước'] },
        { ...fill, distractors: ['Lục lạp', 'nhân'] },
      ]),
    ).join(' | ');
    expect(errs).toMatch(/trùng vế/);
    expect(errs).toMatch(/trùng bước/);
    expect(errs).toMatch(/từ nhiễu/);
  });
  it('bài từ 3 câu phải có ít nhất 3 dạng', () => {
    expect(businessRuleViolations(lesson([fill, fill, ordering])).join(' ')).toMatch(/3 dạng/);
    expect(businessRuleViolations(lesson([fill, ordering]))).toEqual([]);
  });
});

describe('bám nguồn (E3)', () => {
  const chunks = new Map([['c1', chunk]]);
  it('hợp lệ khi đáp án điền khuyết có trong chunk và vế phải MATCHING có từ chung', () => {
    expect(groundingErrors(lesson([matching, ordering, fill]), chunks)).toEqual([]);
  });
  it('đáp án điền khuyết không có trong chunk', () => {
    const errs = groundingErrors(
      lesson([{ ...fill, answer: 'ty thể', distractors: ['a1', 'b2'] }]),
      chunks,
    );
    expect(errs.join(' ')).toMatch(/không có trong tài liệu/);
  });
  it('vế phải MATCHING không có từ nào trong chunk', () => {
    const bad = {
      ...matching,
      pairs: [...matching.pairs.slice(0, 2), { left: 'X', right: 'vũ trụ bao la' }],
    };
    expect(groundingErrors(lesson([bad]), chunks).join(' ')).toMatch(/vũ trụ bao la/);
  });
  it('đoạn trích của câu đọc hiểu phải có nguyên văn trong chunk', () => {
    const reading: QuestionOutputT = {
      type: 'MULTIPLE_CHOICE',
      prompt: 'Theo đoạn trích, ý nào đúng?',
      passage: chunk.slice(0, 60),
      options: ['A', 'B', 'C', 'D'].map((content, i) => ({ content, isCorrect: i === 0 })),
      explanation: 'Đoạn trích nói rõ điều này.',
      sourceChunkId: 'c1',
      sourceQuote: chunk,
    };
    expect(groundingErrors(lesson([reading]), chunks)).toEqual([]);
    const made = {
      ...reading,
      passage: 'Đoạn này do mô hình tự nghĩ ra, không có trong tài liệu.',
    };
    expect(groundingErrors(lesson([made]), chunks).join(' ')).toMatch(/nguyên văn/);
  });
  it('validateLessonOutput chặn bài sai nguồn', () => {
    const res = validateLessonOutput(
      lesson([{ ...fill, answer: 'ty thể', distractors: ['a1', 'b2'] }]),
      {
        availableChunkIds: ['c1'],
        chunkContentById: new Map([['c1', chunk]]),
        existingLessonTitles: [],
      },
    );
    expect(res.ok).toBe(false);
  });
});

describe('prompt và mock lesson@5', () => {
  it('prompt liệt kê dạng mới', () => {
    expect(LESSON_PROMPT_VERSION).toBe('lesson@5');
    const p = lessonPrompt({
      language: 'vi',
      courseTitle: 'Sinh',
      nodeTitle: 'Quang hợp',
      nodeDescription: 'x',
      chunks: [],
    });
    for (const v of ['"MATCHING"', '"ORDERING"', 'distractors']) expect(p).toContain(v);
  });
  it('mock sinh bài qua validator và có ≥3 dạng', async () => {
    const id = '01a0e8a1-7a34-7299-9c09-000000000001';
    const content = 'HTTP là giao thức phi trạng thái. '.repeat(8).trim();
    const prompt = lessonPrompt({
      language: 'vi',
      courseTitle: 'HTTP',
      nodeTitle: 'Giao thức HTTP',
      nodeDescription: 'Mô tả mục',
      chunks: [{ id, content }],
    });
    const res = await new MockLlmProvider(1).generate({ prompt, maxTokens: 4000 });
    const out = validateLessonOutput(JSON.parse(res.text), {
      availableChunkIds: [id],
      chunkContentById: new Map([[id, content]]),
      existingLessonTitles: [],
    });
    expect(out.ok ? [] : out.errors).toEqual([]);
    if (out.ok) {
      const types = new Set(out.lesson.exercises.flatMap((e) => e.questions.map((q) => q.type)));
      expect(types.size).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('chuẩn hoá khớp với bộ chấm API (review G3)', () => {
  it('vế chỉ khác dấu thanh bị coi là trùng (bộ chấm bỏ dấu)', () => {
    const bad = {
      ...matching,
      pairs: [...matching.pairs.slice(0, 2), { left: 'Lục lap', right: 'khác hẳn' }],
    };
    expect(businessRuleViolations(lesson([bad])).join(' ')).toMatch(/trùng vế/);
  });
  it('chunk dạng NFD vẫn khớp đáp án NFC', () => {
    const nfd = new Map([['c1', chunk.normalize('NFD')]]);
    expect(groundingErrors(lesson([matching, fill]), nfd)).toEqual([]);
  });
});
