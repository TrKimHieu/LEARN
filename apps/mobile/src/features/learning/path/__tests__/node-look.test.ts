import { nodeKind, nodeLabel } from '../node-look';

describe('nodeKind', () => {
  it('ngưỡng 0,8 và 0,5 khớp API', () => {
    expect(nodeKind(0.8, false)).toBe('mastered');
    expect(nodeKind(0.79, false)).toBe('faded');
    expect(nodeKind(0.5, false)).toBe('faded');
    expect(nodeKind(0.49, false)).toBe('cracked');
    expect(nodeKind(null, false)).toBe('new');
  });
  it('bài kế tiếp luôn nổi bật, kể cả chưa học hay đang nứt', () => {
    expect(nodeKind(null, true)).toBe('next');
    expect(nodeKind(0.3, true)).toBe('next');
  });
});

describe('nodeLabel', () => {
  it('nhãn cho trình đọc màn hình theo từng trạng thái', () => {
    expect(nodeLabel(3, 'Ti thể', 'cracked')).toBe('Bài 3: Ti thể, cần ôn lại');
    expect(nodeLabel(1, 'A', 'mastered')).toBe('Bài 1: A, đã thuộc');
    expect(nodeLabel(2, 'B', 'faded')).toBe('Bài 2: B, đang mờ dần');
    expect(nodeLabel(4, 'C', 'next')).toBe('Bài 4: C, bài tiếp theo');
    expect(nodeLabel(5, 'D', 'new')).toBe('Bài 5: D, chưa học');
  });
});
