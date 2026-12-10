import { describe, expect, it } from 'vitest';
import { buildPath, type PathNode } from './learning-path';

const L = (id: string, completed: boolean) => ({ id, title: id, completed });

describe('buildPath', () => {
  it('xong, chưa, chưa → done/current/todo, zigzag 0,1,0', () => {
    const p = buildPath([L('l1', true), L('l2', false), L('l3', false)], {}, 0) as PathNode[];
    expect(p.map((n) => n.state)).toEqual(['done', 'current', 'todo']);
    expect(p.map((n) => n.offset)).toEqual([0, 1, 0]);
  });

  it('tất cả xong thì không có current', () => {
    const p = buildPath([L('l1', true), L('l2', true)], {}, 0) as PathNode[];
    expect(p.some((n) => n.state === 'current')).toBe(false);
  });

  it('chèn nút ôn sau bài xong cuối', () => {
    const p = buildPath([L('l1', true), L('l2', true), L('l3', false)], {}, 6);
    expect(p[2]).toEqual({ kind: 'review', count: 6 });
    expect(p).toHaveLength(4);
  });

  it('đếm câu sai theo bài', () => {
    const p = buildPath([L('l1', true)], { l1: 2 }, 0) as PathNode[];
    expect(p[0]!.wrongCount).toBe(2);
  });

  it('rỗng', () => {
    expect(buildPath([], {}, 3)).toEqual([]);
  });
});
