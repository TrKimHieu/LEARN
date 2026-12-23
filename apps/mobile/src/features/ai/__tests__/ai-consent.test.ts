import { useAiConsent } from '../ai-consent';

const mockStore = new Map<string, string>();
const mockConfirm = jest.fn();
jest.mock('@/features/offline/offline-provider', () => ({
  useOffline: () => ({
    kv: { get: async (k: string) => mockStore.get(k) ?? null, set: async (k: string, v: string) => void mockStore.set(k, v) },
  }),
}));
jest.mock('@/lib/dialog', () => ({ confirmAction: (o: unknown) => mockConfirm(o) }));

beforeEach(() => {
  mockStore.clear();
  mockConfirm.mockReset();
});

it('từ chối thì chặn và lần sau hỏi lại; đồng ý thì chỉ hỏi một lần', async () => {
  // eslint-disable-next-line react-hooks/rules-of-hooks -- hook không dùng state React, gọi thẳng được
  const consent = useAiConsent();
  mockConfirm.mockResolvedValueOnce(false);
  await expect(consent()).rejects.toThrow('chưa đồng ý');
  mockConfirm.mockResolvedValueOnce(true);
  await consent();
  await consent();
  expect(mockConfirm).toHaveBeenCalledTimes(2);
});
