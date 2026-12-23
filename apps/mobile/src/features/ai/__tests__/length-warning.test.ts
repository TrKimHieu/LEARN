import { lengthWarning, totalChunks } from '../length-warning';

it('chỉ hỏi lại khi tài liệu quá ngắn hoặc quá dài', () => {
  expect(lengthWarning(0)).toBeNull();
  expect(lengthWarning(1)?.title).toMatch(/ngắn/);
  expect(lengthWarning(2)).toBeNull();
  expect(lengthWarning(100)).toBeNull();
  expect(lengthWarning(101)?.title).toMatch(/dài/);
});

it('chỉ cộng tài liệu đã trích xong', () => {
  expect(
    totalChunks([
      { status: 'EXTRACTED', chunkCount: 3 },
      { status: 'FAILED', chunkCount: 9 },
      { status: 'EXTRACTED', chunkCount: null },
    ]),
  ).toBe(3);
});
