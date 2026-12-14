import { describeCorrect, describeGiven, type Question } from '../answers';
import { moveItem, payloadOf, setPair } from '../question-types/arrange';

const q = (over: Partial<Question>) =>
  ({ id: 'q1', prompt: 'p', options: [], points: 1, orderIndex: 0, ...over }) as Question;

describe('moveItem', () => {
  it('đổi chỗ với phần tử kề, giữ nguyên ở biên', () => {
    expect(moveItem(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c']);
    expect(moveItem(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b']);
    expect(moveItem(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
  });
});

describe('setPair', () => {
  it('mỗi vế trái giữ đúng một vế phải, theo thứ tự vế trái', () => {
    const left = ['A', 'B'];
    let pairs = setPair([], left, 'B', '2');
    pairs = setPair(pairs, left, 'A', '1');
    pairs = setPair(pairs, left, 'B', '3');
    expect(pairs).toEqual([
      { left: 'A', right: '1' },
      { left: 'B', right: '3' },
    ]);
  });
});

describe('payloadOf', () => {
  it('đọc payload đúng dạng, thiếu thì null (client cũ/dữ liệu mock)', () => {
    expect(payloadOf(q({ type: 'ORDERING', payload: { steps: ['x'] } }), 'steps')).toEqual({
      steps: ['x'],
    });
    expect(payloadOf(q({ type: 'ORDERING' }), 'steps')).toBeNull();
    expect(
      payloadOf(q({ type: 'FILL_BLANK', payload: { left: [], right: [] } }), 'bank'),
    ).toBeNull();
  });
});

describe('describeCorrect/describeGiven dạng mới', () => {
  it('MATCHING và ORDERING ra chữ', () => {
    const m = q({ type: 'MATCHING' });
    expect(describeCorrect(m, { pairs: [{ left: 'A', right: '1' }] })).toBe('A → 1');
    expect(
      describeGiven(m, { type: 'MATCHING', questionId: 'q1', pairs: [{ left: 'A', right: '2' }] }),
    ).toBe('A → 2');
    const o = q({ type: 'ORDERING' });
    expect(describeCorrect(o, { order: ['x', 'y'] })).toBe('1. x · 2. y');
    expect(describeGiven(o, { type: 'ORDERING', questionId: 'q1', order: ['y', 'x'] })).toBe(
      '1. y · 2. x',
    );
  });
});
