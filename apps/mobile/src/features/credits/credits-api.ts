import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { router } from 'expo-router';
import type {
  CreditAction,
  CreditOrder,
  CreditOrderDetail,
  CreditsResponse,
  CreditTransactionPage,
} from '@/contracts';
import { apiFetch, ApiClientError } from '@/lib/api-client';
import { confirmAction } from '@/lib/dialog';
import { creditText } from './credit-text';
import { routes } from '@/lib/routes';
import { tr } from '@/i18n';

const CREDITS = ['credits'];
const ORDER_POLL_MS = 4000;

export function useCredits() {
  return useQuery({
    queryKey: [...CREDITS, 'overview'],
    queryFn: ({ signal }) => apiFetch<CreditsResponse>('/api/v1/credits', { signal }),
  });
}

export function refreshCredits(client: QueryClient) {
  return client.invalidateQueries({ queryKey: CREDITS });
}

/** Gọi trong `onSettled` của mọi thao tác AI: cập nhật số dư, và nếu thiếu credit thì mời nạp. */
export function useAfterSpend() {
  const client = useQueryClient();
  return (error: unknown) => {
    void refreshCredits(client);
    if (!(error instanceof ApiClientError) || error.code !== 'INSUFFICIENT_CREDITS') return;
    void confirmAction({
      title: tr('Không đủ credit'),
      message: error.message,
      confirmLabel: tr('Nạp credit'),
      cancelLabel: tr('Để sau'),
      destructive: false,
    }).then((ok) => ok && router.push(routes.credits));
  };
}

/** Nhãn nút AI kèm giá, vd "Sinh bài học · 5.000 credit". Chưa biết giá thì chỉ hiện nhãn. */
export function useCostLabel() {
  const costs = useCredits().data?.costs;
  return (label: string, action: CreditAction) =>
    costs ? `${label} · ${creditText(costs[action])}` : label;
}

export function useCreditTransactions() {
  return useInfiniteQuery({
    queryKey: [...CREDITS, 'transactions'],
    queryFn: ({ pageParam, signal }) =>
      apiFetch<CreditTransactionPage>(
        `/api/v1/credits/transactions${pageParam ? `?cursor=${encodeURIComponent(pageParam)}` : ''}`,
        { signal },
      ),
    initialPageParam: '',
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useCreditOrders() {
  return useQuery({
    queryKey: [...CREDITS, 'orders'],
    queryFn: ({ signal }) =>
      apiFetch<{ orders: CreditOrder[] }>('/api/v1/credits/orders', { signal }),
  });
}

/**
 * Chờ tiền về: hỏi lại khi app đang mở, quay lại từ app ngân hàng thì hỏi ngay. Đơn hết hạn vẫn hỏi:
 * tiền tới muộn máy chủ vẫn cộng credit.
 */
export function useCreditOrder(id: string) {
  return useQuery({
    queryKey: [...CREDITS, 'order', id],
    queryFn: ({ signal }) =>
      apiFetch<CreditOrderDetail>(`/api/v1/credits/orders/${id}`, { signal }),
    refetchInterval: (q) => (q.state.data?.status === 'PAID' ? false : ORDER_POLL_MS),
    refetchOnWindowFocus: (q) => (q.state.data?.status === 'PAID' ? false : 'always'),
  });
}

export function useCreateCreditOrder() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (packageCode: string) =>
      apiFetch<CreditOrderDetail>('/api/v1/credits/orders', {
        method: 'POST',
        body: { packageCode },
      }),
    onSuccess: (order) => {
      client.setQueryData([...CREDITS, 'order', order.id], order);
      void client.invalidateQueries({ queryKey: [...CREDITS, 'orders'] });
    },
  });
}

export function usePayDemoOrder(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<CreditOrderDetail>(`/api/v1/credits/orders/${id}/demo-pay`, { method: 'POST' }),
    onSuccess: () => refreshCredits(client),
  });
}
