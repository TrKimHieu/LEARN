import { QueryClient } from '@tanstack/react-query';
import { warmDecks } from '../deck-cache';

it('tải sẵn danh sách, thẻ đến hạn và nội dung từng bộ; còn mới thì không hỏi lại', async () => {
  const qc = new QueryClient();
  const fetchJson = jest.fn(async (path: string) => (path === '/api/v1/decks' ? { decks: [{ id: 'd1' }, { id: 'd2' }] } : { path }));
  await warmDecks(qc, fetchJson as never);
  expect(qc.getQueryData(['decks', 'd2'])).toEqual({ path: '/api/v1/decks/d2/cards' });
  expect(qc.getQueryData(['decks', 'all', 'due'])).toBeDefined();
  await warmDecks(qc, fetchJson as never);
  expect(fetchJson).toHaveBeenCalledTimes(4);
  qc.clear();
});
