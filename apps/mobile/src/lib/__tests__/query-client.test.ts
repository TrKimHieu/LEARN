import { MutationObserver, onlineManager } from '@tanstack/react-query';
import { queryClient } from '../query-client';

jest.mock('../monitoring', () => ({ reportError: jest.fn(), worthReporting: () => false }));
jest.mock('../offline/persister', () => ({ PERSIST_MAX_AGE: 1000 }));
jest.mock('@/lib/config', () => ({
  config: { apiUrl: 'https://api.test', environment: 'development' },
}));

afterEach(() => {
  onlineManager.setOnline(true);
  queryClient.clear();
});

it('mất mạng thì báo lỗi ngay, không treo nút rồi tự gửi khi có mạng lại', async () => {
  onlineManager.setOnline(false);
  const mutationFn = jest.fn(async () => {
    throw new Error('mất mạng');
  });
  const observer = new MutationObserver(queryClient, { mutationFn });
  observer.mutate().catch(() => undefined);
  await new Promise((r) => setTimeout(r, 20));
  expect(observer.getCurrentResult().isError).toBe(true);
  onlineManager.setOnline(true);
  await new Promise((r) => setTimeout(r, 20));
  expect(mutationFn).toHaveBeenCalledTimes(1);
});
