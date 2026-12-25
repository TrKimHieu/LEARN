import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NotificationList } from '@/contracts';
import { apiFetch } from '@/lib/api-client';

const KEY = ['notifications'] as const;

/** Polling nhẹ: hỏi lại khi quay lại cửa sổ và mỗi phút (không realtime). */
export function useNotifications() {
  return useQuery({
    queryKey: KEY,
    queryFn: ({ signal }) => apiFetch<NotificationList>('/api/v1/notifications', { signal }),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true, // app quay lại foreground (focusManager)
  });
}

export function useMarkAllRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/notifications/read', { method: 'POST', body: { all: true } }),
    // Huy hiệu tắt ngay khi rời màn, không đợi máy chủ.
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: KEY });
      const before = queryClient.getQueryData<NotificationList>(KEY);
      const readAt = new Date().toISOString();
      queryClient.setQueryData<NotificationList>(
        KEY,
        before && {
          ...before,
          unread: 0,
          notifications: before.notifications.map((n) => (n.readAt ? n : { ...n, readAt })),
        },
      );
      return before;
    },
    onError: (_error, _input, before) => queryClient.setQueryData(KEY, before),
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}
