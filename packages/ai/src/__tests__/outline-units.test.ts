import { describe, expect, it } from 'vitest';
import { MockLlmProvider } from '../llm/mock';
import {
  batchOutlineChunks,
  outlinePrompt,
  termKey,
  unitChunkIds,
  unitOutlineErrors,
} from '../prompts/outline';
import { UnitOutlineOutput, type UnitOutputT } from '../schemas/output';

const unit = (over: Partial<UnitOutputT> = {}): UnitOutputT => ({
  title: 'Chương HTTP',
  guidebookMd: '- HTTP phi trạng thái [1]\n- Có nhiều phương thức [2]',
  concepts: [{ term: 'HTTP', definition: 'Giao thức truyền tải', chunkId: 'a' }],
  nodes: [
    { title: 'Bài 1', description: 'Mô tả bài một', chunkIds: ['a', 'b'] },
    { title: 'Bài 2', description: 'Mô tả bài hai', chunkIds: ['b', 'c'] },
  ],
  ...over,
});

describe('termKey', () => {
  it('chuẩn hoá hoa thường, khoảng trắng, dấu câu đầu/cuối', () => {
    expect(termKey('  Quang  Hợp. ')).toBe('quang hợp');
    expect(termKey('Quang hợp')).toBe(termKey(' quang hợp.'));
  });
});

describe('unitChunkIds', () => {
  it('hợp chunk của các bài, không trùng, giữ thứ tự', () => {
    expect(unitChunkIds(unit())).toEqual(['a', 'b', 'c']);
  });
});

describe('unitOutlineErrors', () => {
  const ids = new Set(['a', 'b', 'c']);
  const outline = (u: UnitOutputT) => ({
    courseTitle: 'HTTP',
    language: 'vi' as const,
    units: [u],
  });

  it('outline hợp lệ không có lỗi', () => {
    expect(unitOutlineErrors(outline(unit()), ids)).toEqual([]);
  });
  it('báo chunkId lạ ở bài và ở khái niệm', () => {
    const u = unit({
      nodes: [{ title: 'Bài 1', description: 'Mô tả bài một', chunkIds: ['zz'] }],
      concepts: [{ term: 'X', definition: 'Định nghĩa X', chunkId: 'yy' }],
      guidebookMd: '- ý chính [1]',
    });
    const errs = unitOutlineErrors(outline(u), ids).join(' ');
    expect(errs).toContain('zz');
    expect(errs).toContain('yy');
  });
  it('báo trích dẫn vượt số chunk của chương', () => {
    const u = unit({
      nodes: [{ title: 'Bài 1', description: 'Mô tả bài một', chunkIds: ['a', 'b'] }],
      guidebookMd: '- ý [3]',
    });
    expect(unitOutlineErrors(outline(u), ids).join(' ')).toMatch(/\[3\]/);
  });
  it('báo khái niệm trùng sau chuẩn hoá trong một chương', () => {
    const u = unit({
      concepts: [
        { term: 'Quang hợp', definition: 'Định nghĩa một', chunkId: 'a' },
        { term: ' quang hợp.', definition: 'Định nghĩa hai', chunkId: 'b' },
      ],
    });
    expect(unitOutlineErrors(outline(u), ids).join(' ')).toMatch(/trùng/);
  });
});

describe('batchOutlineChunks', () => {
  const c = (id: string, headingPath: string, len = 10) => ({
    id,
    headingPath,
    preview: 'x'.repeat(len),
  });

  it('gom theo heading cấp 1, không cắt ngang một phần', () => {
    const chunks = [
      c('1', 'A > a1', 40),
      c('2', 'A > a2', 40),
      c('3', 'B', 40),
      c('4', 'B > b1', 40),
    ];
    expect(batchOutlineChunks(chunks, 100).map((b) => b.map((x) => x.id))).toEqual([
      ['1', '2'],
      ['3', '4'],
    ]);
  });
  it('một phần lớn hơn maxChars thì bị cắt', () => {
    const chunks = [c('1', 'A', 60), c('2', 'A', 60), c('3', 'A', 60)];
    expect(batchOutlineChunks(chunks, 100).map((b) => b.map((x) => x.id))).toEqual([
      ['1'],
      ['2'],
      ['3'],
    ]);
  });
  it('không có heading thì cắt theo kích thước', () => {
    const chunks = Array.from({ length: 10 }, (_, i) => c(String(i), '', 30));
    const batches = batchOutlineChunks(chunks, 100);
    expect(batches.length).toBeGreaterThan(1);
    expect(batches.flat().map((x) => x.id)).toEqual(chunks.map((x) => x.id));
  });
  it('tài liệu nhỏ: một batch', () => {
    expect(batchOutlineChunks([c('1', 'A'), c('2', 'B')], 1000)).toHaveLength(1);
  });
});

describe('mock LLM trả outline theo chương', () => {
  it('khớp schema UnitOutlineOutput và qua validator', async () => {
    const chunks = [
      { id: 'a', headingPath: 'HTTP > Phương thức', preview: 'GET lấy dữ liệu' },
      { id: 'b', headingPath: 'HTTP > Mã', preview: '200 là thành công' },
      { id: 'c', headingPath: 'Cookie', preview: 'Cookie lưu trạng thái' },
    ];
    const res = await new MockLlmProvider(1).generate({
      prompt: outlinePrompt({ language: 'vi', chunks, maxUnits: 30 }),
      maxTokens: 4000,
    });
    const parsed = UnitOutlineOutput.parse(JSON.parse(res.text));
    expect(parsed.units.length).toBe(2);
    expect(unitOutlineErrors(parsed, new Set(['a', 'b', 'c']))).toEqual([]);
  });
});
