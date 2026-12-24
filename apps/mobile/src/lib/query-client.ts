import { focusManager, MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';
import { ApiClientError } from './api-client';
import { reportError, worthReporting } from './monitoring';
import { PERSIST_MAX_AGE } from './offline/persister';

/**
 * React Query cho React Native: "cửa sổ được focus" = app quay lại foreground (AppState), để dữ
 * liệu tự làm mới khi người dùng mở lại app. staleTime 30s như web (HANDBOOK §12.2).
 */
if (Platform.OS !== 'web') {
  focusManager.setEventListener((handleFocus) => {
    const sub = AppState.addEventListener('change', (state) => handleFocus(state === 'active'));
    return () => sub.remove();
  });
}
// Trạng thái online do `startNetworkSync` (src/lib/offline/network.ts) điều khiển từ expo-network,
// không ép luôn true: offline thì query tạm dừng thay vì lỗi, và nút nộp bài bị khoá.

const report = (kind: string) => (error: Error) => {
  if (worthReporting(error)) reportError(error, kind);
};

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: report('query') }),
  mutationCache: new MutationCache({ onError: report('mutation') }),
  defaultOptions: {
    // Mặc định là chờ có mạng: nút quay mãi, rồi tự gửi lúc người dùng đã bỏ đi. Báo lỗi ngay thì hơn.
    mutations: { networkMode: 'always' },
    queries: {
      staleTime: 30_000,
      // Mặc định 5 phút: màn vừa rời bị bỏ khỏi cache lưu trên máy, mất mạng thì không mở lại được.
      gcTime: PERSIST_MAX_AGE,
      // Lỗi 4xx là trả lời thật của server (không có quyền, không tồn tại) — thử lại vô ích.
      retry: (count, err) =>
        !(err instanceof ApiClientError && err.status >= 400 && err.status < 500) && count < 2,
    },
  },
});
