import { MutationObserver } from '@tanstack/react-query';
import { ApiClientError } from '../api-client';
import { queryClient } from '../query-client';

const mockReport = jest.fn();
jest.mock('../monitoring', () => ({
  ...jest.requireActual('../monitoring'),
  reportError: (...a: unknown[]) => mockReport(...a),
}));

beforeEach(() => mockReport.mockClear());
afterEach(() => queryClient.clear());

const load = (error: Error) =>
  queryClient
    .fetchQuery({ queryKey: [error.message], queryFn: () => Promise.reject(error), retry: false })
    .catch(() => undefined);
const save = (error: Error) =>
  new MutationObserver(queryClient, { mutationFn: () => Promise.reject(error) })
    .mutate()
    .catch(() => undefined);

it('lỗi máy chủ khi tải hoặc lưu được báo về, kèm loại thao tác', async () => {
  const error = new ApiClientError(500, undefined, 'hỏng');
  await load(error);
  await save(error);
  expect(mockReport.mock.calls).toEqual([
    [error, 'query'],
    [error, 'mutation'],
  ]);
});

it('mất mạng và lỗi 4xx không báo', async () => {
  await load(new ApiClientError(0, 'NETWORK', 'mất mạng'));
  await save(new ApiClientError(422, undefined, 'sai dữ liệu'));
  expect(mockReport).not.toHaveBeenCalled();
});
