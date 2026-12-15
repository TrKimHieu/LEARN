import { describe, expect, it } from 'vitest';
import type { UnitOutlineOutputT } from '@learn/ai';
import { chunksNotYetCovered, unitRowsFromOutline } from '../unit-plan';

const outline: UnitOutlineOutputT = {
  courseTitle: 'HTTP',
  language: 'vi',
  units: [
    {
      title: 'Chương A',
      guidebookMd: '- ý A [1]',
      concepts: [
        { term: 'Quang hợp', definition: 'Định nghĩa một', chunkId: 'a' },
        { term: 'Diệp lục', definition: 'Định nghĩa hai', chunkId: 'b' },
      ],
      nodes: [
        { title: 'Bài 1', description: 'Mô tả bài một', chunkIds: ['a', 'b'] },
        { title: 'Bài 2', description: 'Mô tả bài hai', chunkIds: ['b', 'c'] },
      ],
    },
    {
      title: 'Chương B',
      guidebookMd: '- ý B [1]',
      concepts: [{ term: ' quang hợp.', definition: 'Trùng chương trước', chunkId: 'c' }],
      nodes: [{ title: 'Bài 3', description: 'Mô tả bài ba', chunkIds: ['d'] }],
    },
  ],
};

describe('unitRowsFromOutline', () => {
  it('đánh số chương từ startIndex, PENDING, plan giữ đúng nodes, sourceChunkIds hợp lại', () => {
    const { units } = unitRowsFromOutline('course', outline, 3);
    expect(units.map((u) => [u.orderIndex, u.title, u.status])).toEqual([
      [3, 'Chương A', 'PENDING'],
      [4, 'Chương B', 'PENDING'],
    ]);
    expect(units[0]!.plan).toEqual(outline.units[0]!.nodes);
    expect(units[0]!.sourceChunkIds).toEqual(['a', 'b', 'c']);
    expect(units[0]!.guidebookMd).toBe('- ý A [1]');
    expect(new Set(units.map((u) => u.id)).size).toBe(2);
  });

  it('khái niệm trùng termKey trong cả khoá chỉ giữ cái đầu, gắn đúng chương', () => {
    const { units, concepts } = unitRowsFromOutline('course', outline, 0);
    expect(concepts.map((c) => [c.termKey, c.unitId])).toEqual([
      ['quang hợp', units[0]!.id],
      ['diệp lục', units[0]!.id],
    ]);
    expect(concepts[0]).toMatchObject({
      courseId: 'course',
      term: 'Quang hợp',
      sourceChunkId: 'a',
    });
  });
});

describe('chunksNotYetCovered', () => {
  const chunks = [
    { id: 'a1', documentId: 'A' },
    { id: 'a2', documentId: 'A' },
    { id: 'b1', documentId: 'B' },
  ];

  it('bỏ cả tài liệu đã có chương, giữ tài liệu mới', () => {
    expect(chunksNotYetCovered(chunks, [['a1']]).map((c) => c.id)).toEqual(['b1']);
  });

  it('khoá chưa có chương thì giữ nguyên', () => {
    expect(chunksNotYetCovered(chunks, [])).toEqual(chunks);
  });
});
