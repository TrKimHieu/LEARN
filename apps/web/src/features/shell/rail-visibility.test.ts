import { describe, expect, it } from 'vitest';
import { showRail } from './rail-visibility';

describe('showRail', () => {
  it.each([
    ['/dashboard', true],
    ['/courses', true],
    ['/decks', true],
    ['/progress', true],
    ['/courses/c1', true],
    ['/courses/new', false],
    ['/admin', false],
    ['/admin/users', false],
    ['/review', false],
    ['/courses/c1/lessons/l1', false],
    ['/courses/c1/lessons/l1/practice', false],
  ])('showRail(%s) = %s', (p, v) => expect(showRail(p)).toBe(v));
});
