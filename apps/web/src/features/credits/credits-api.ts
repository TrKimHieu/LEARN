import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreditAction,
  CreditOrder,
  CreditOrderDetail,
  CreditPricing,
  CreditsResponse,
  CreditTransactionPage,
} from '@learn/contracts';
import { apiFetch } from '@/lib/api-client';
import { refreshCredits } from '@/lib/query-refresh';
import { creditText } from './credit-text';

const CREDITS = ['credits'];
const ORDER_POLL_MS = 4000;

export function useCredits(enabled = true) {
  return useQuery({
    enabled,
    queryKey: [...CREDITS, 'overview'],
    queryFn: () => apiFetch<CreditsResponse>('/api/v1/credits'),
  });
}

/** Bảng giá công khai cho khách chưa đăng nhập. */
export function useCreditPricing(enabled: boolean) {
  return useQuery({
    enabled,
    queryKey: [...CREDITS, 'pricing'],
    queryFn: () => apiFetch<CreditPricing>('/api/v1/credits/pricing'),
  });
}

/** Nhãn nút AI kèm giá, vd "Sinh thẻ · 2.000 credit". Chưa biết giá thì chỉ hiện nhãn. */
export function useCostLabel() {
  const costs = useCredits().data?.costs;
  return (label: string, action: CreditAction) =>
    costs ? `${label} · ${creditText(costs[action])}` : label;
}

export function useCreditTransactions() {
  return useInfiniteQuery({
    queryKey: [...CREDITS, 'transactions'],
    queryFn: ({ pageParam }) =>
      apiFetch<CreditTransactionPage>(
        `/api/v1/credits/transactions${pageParam ? `?cursor=${encodeURIComponent(pageParam)}` : ''}`,
      ),
    initialPageParam: '',
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useCreditOrders() {
  return useQuery({
    queryKey: [...CREDITS, 'orders'],
    queryFn: () => apiFetch<{ orders: CreditOrder[] }>('/api/v1/credits/orders'),
  });
}

/** Chờ tiền về: hỏi lại khi tab đang mở, dừng khi đơn đã xong hoặc hết hạn. */
export function useCreditOrder(id: string) {
  return useQuery({
    queryKey: [...CREDITS, 'order', id],
    queryFn: () => apiFetch<CreditOrderDetail>(`/api/v1/credits/orders/${id}`),
    refetchInterval: (q) => (q.state.data?.status === 'PENDING' ? ORDER_POLL_MS : false),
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
