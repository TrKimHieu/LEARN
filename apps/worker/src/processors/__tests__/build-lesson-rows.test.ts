import { describe, it, expect } from 'vitest';
import type { LessonOutputT } from '@learn/ai';
import { buildLessonRows, questionContentHash } from '../lesson-generate.processor';

const question = (n: number) => ({
  type: 'MULTIPLE_CHOICE' as const,
  prompt: `câu ${n}`,
  explanation: `vì vậy ${n}`,
  sourceChunkId: `chunk-${n}`,
  sourceQuote: `câu nguồn ${n}`,
  options: [
    { content: 'A', isCorrect: n % 2 === 0 },
    { content: 'B', isCorrect: n % 2 !== 0 },
  ],
});

const lesson = (title: string, questionCount = 2): LessonOutputT =>
  ({
    title,
    summary: `tóm tắt ${title}`,
    contentMd: `# ${title}`,
    estimatedMinutes: 10,
    sourceChunkIds: ['chunk-1'],
    exercises: [
      {
        title: `bài tập ${title}`,
        instruction: 'làm đi',
        difficulty: 'MEDIUM',
        questions: Array.from({ length: questionCount }, (_, i) => ({
          ...question(i + 1),
          prompt: `${title} câu ${i + 1}`,
        })),
      },
    ],
  }) as unknown as LessonOutputT;

const ctx = { courseId: 'course-1', aiJobId: 'job-1', startIndex: 0 };

describe('buildLessonRows', () => {
  it('sinh đủ 4 nhóm dòng cho createMany', () => {
    const rows = buildLessonRows(
      [
        { lesson: lesson('A'), confidence: 'HIGH' },
        { lesson: lesson('B'), confidence: 'LOW' },
      ],
      ctx,
    );
    expect(rows.lessons).toHaveLength(2);
    expect(rows.exercises).toHaveLength(2); // 1 bài tập mỗi bài học
    expect(rows.questions).toHaveLength(4); // 2 câu mỗi bài tập
    expect(rows.options).toHaveLength(8); // 2 phương án mỗi câu
  });

  it('orderIndex nối tiếp từ startIndex, theo đúng thứ tự outline', () => {
    const rows = buildLessonRows(
      [
        { lesson: lesson('A'), confidence: 'HIGH' },
        { lesson: lesson('B'), confidence: 'HIGH' },
        { lesson: lesson('C'), confidence: 'HIGH' },
      ],
      { ...ctx, startIndex: 5 },
    );
    expect(rows.lessons.map((l) => [l.title, l.orderIndex])).toEqual([
      ['A', 5],
      ['B', 6],
      ['C', 7],
    ]);
  });

  it('khoá ngoại nối đúng: exercise → lesson, question → exercise, option → question', () => {
    const rows = buildLessonRows([{ lesson: lesson('A'), confidence: 'HIGH' }], ctx);
    const lessonId = rows.lessons[0]?.id;
    const exerciseId = rows.exercises[0]?.id;
    const questionIds = new Set(rows.questions.map((q) => q.id));

    expect(rows.exercises.every((e) => e.lessonId === lessonId)).toBe(true);
    expect(rows.questions.every((q) => q.exerciseId === exerciseId)).toBe(true);
    expect(rows.options.every((o) => questionIds.has(o.questionId as string))).toBe(true);
  });

  it('id là duy nhất trên toàn bộ các dòng sinh ra', () => {
    const rows = buildLessonRows(
      [
        { lesson: lesson('A'), confidence: 'HIGH' },
        { lesson: lesson('B'), confidence: 'HIGH' },
      ],
      ctx,
    );
    const ids = [...rows.lessons, ...rows.exercises, ...rows.questions, ...rows.options].map(
      (r) => r.id,
    );
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('nhãn phương án là A, B, C… theo thứ tự', () => {
    const rows = buildLessonRows([{ lesson: lesson('A', 1), confidence: 'HIGH' }], ctx);
    expect(rows.options.map((o) => o.label)).toEqual(['A', 'B']);
    expect(rows.options.map((o) => o.orderIndex)).toEqual([0, 1]);
  });

  it('MULTIPLE_CHOICE lưu correctIndex khớp phương án isCorrect', () => {
    const rows = buildLessonRows([{ lesson: lesson('A', 1), confidence: 'HIGH' }], ctx);
    // question(1): B đúng → index 1
    expect(rows.questions[0]?.correctAnswer).toEqual({ correctIndex: 1 });
  });

  it('danh sách rỗng trả về 4 mảng rỗng, không ném lỗi', () => {
    const rows = buildLessonRows([], ctx);
    expect(rows).toEqual({ lessons: [], exercises: [], questions: [], options: [] });
  });

  const base = {
    explanation: 'giải thích đủ dài',
    sourceChunkId: 'chunk-1',
    sourceQuote: 'câu nguồn 1',
  };
  const typed = (title: string, questions: unknown[]): LessonOutputT =>
    ({
      ...lesson(title),
      exercises: [{ title: 'bt', instruction: 'làm', difficulty: 'EASY', questions }],
    }) as unknown as LessonOutputT;

  it('MATCHING/ORDERING/FILL_BLANK: payload công khai xáo sẵn, correctAnswer giữ đáp án thật', () => {
    const pairs = [
      { left: 'a', right: '1' },
      { left: 'b', right: '2' },
      { left: 'c', right: '3' },
    ];
    const steps = ['s1', 's2', 's3', 's4'];
    const rows = buildLessonRows(
      [
        {
          lesson: typed('T', [
            { ...base, type: 'MATCHING', prompt: 'nối các cặp', pairs },
            { ...base, type: 'ORDERING', prompt: 'xếp các bước', steps },
            {
              ...base,
              type: 'FILL_BLANK',
              prompt: 'điền ___',
              blankHint: 'h',
              answer: 'đúng',
              distractors: ['sai1', 'sai2'],
            },
          ]),
          confidence: 'HIGH',
        },
      ],
      ctx,
    );
    const [m, o, f] = rows.questions;
    expect(m!.correctAnswer).toEqual({ pairs });
    const mp = m!.payload as { left: string[]; right: string[] };
    expect(mp.left).toEqual(['a', 'b', 'c']);
    expect([...mp.right].sort()).toEqual(['1', '2', '3']);
    expect(o!.correctAnswer).toEqual({ order: steps });
    const op = o!.payload as { steps: string[] };
    expect([...op.steps].sort()).toEqual(steps);
    expect(op.steps).not.toEqual(steps); // không bao giờ đưa sẵn đáp án
    expect(f!.correctAnswer).toEqual({ acceptable: ['đúng'] });
    expect([...(f!.payload as { bank: string[] }).bank].sort()).toEqual(
      ['sai1', 'sai2', 'đúng'].sort(),
    );
    expect(rows.questions.every((q) => typeof q.contentHash === 'string')).toBe(true);
  });

  it('bỏ câu trùng hash đã có trong khoá và trong batch; exercise rỗng bị bỏ, orderIndex liên tục', () => {
    const dupA = lesson('A', 1).exercises[0]!.questions[0]!;
    const l = {
      ...lesson('X'),
      exercises: [
        { title: 'e1', instruction: 'i', difficulty: 'EASY', questions: [dupA] },
        {
          title: 'e2',
          instruction: 'i',
          difficulty: 'EASY',
          questions: [
            { ...dupA, prompt: 'mới tinh' },
            { ...dupA, prompt: 'mới tinh' },
          ],
        },
      ],
    } as unknown as LessonOutputT;
    const rows = buildLessonRows([{ lesson: l, confidence: 'HIGH' }], {
      ...ctx,
      existingHashes: new Set([questionContentHash(dupA)]),
    });
    expect(rows.exercises.map((e) => [e.title, e.orderIndex])).toEqual([['e2', 0]]);
    expect(rows.questions.map((q) => [q.prompt, q.orderIndex])).toEqual([['mới tinh', 0]]);
  });

  it('bài mà mọi câu đều trùng thì giữ nguyên câu (không để bài không có bài tập)', () => {
    const only = lesson('A', 1);
    const rows = buildLessonRows([{ lesson: only, confidence: 'HIGH' }], {
      ...ctx,
      existingHashes: new Set([questionContentHash(only.exercises[0]!.questions[0]!)]),
    });
    expect(rows.questions).toHaveLength(1);
  });

  it('hash bỏ qua hoa thường và khoảng trắng của đề', () => {
    const q = lesson('A', 1).exercises[0]!.questions[0]!;
    expect(questionContentHash({ ...q, prompt: '  A   CÂU 1 ' })).toBe(questionContentHash(q));
  });
});
