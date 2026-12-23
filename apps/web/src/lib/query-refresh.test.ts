import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { refreshCourseData, refreshCredits } from './query-refresh';

const seed = (keys: string[][]) => {
  const client = new QueryClient();
  keys.forEach((key) => client.setQueryData(key, 'old'));
  return client;
};
const isStale = (client: QueryClient, key: string[]) =>
  client.getQueryState(key)?.isInvalidated === true;

describe('refreshCourseData', () => {
  it('làm mới danh sách, chi tiết, tài liệu, bài học, tổng quan và credit', async () => {
    const stale = [
      ['courses'],
      ['courses', 'c1'],
      ['courses', 'c1', 'documents'],
      ['courses', 'c1', 'lessons'],
      ['progress', 'overview'],
      ['progress', 'courses'],
      ['credits'],
    ];
    const client = seed([...stale, ['me']]);
    await refreshCourseData(client);
    stale.forEach((key) => expect(isStale(client, key), key.join('/')).toBe(true));
    expect(isStale(client, ['me'])).toBe(false);
  });
});

describe('refreshCredits', () => {
  it('chỉ làm mới credit', async () => {
    const client = seed([['credits'], ['courses']]);
    await refreshCredits(client);
    expect(isStale(client, ['credits'])).toBe(true);
    expect(isStale(client, ['courses'])).toBe(false);
  });
});
