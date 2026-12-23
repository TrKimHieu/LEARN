import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { GameState } from '@/contracts';
import { apiFetch } from '@/lib/api-client';

/** Khoá nằm dưới `progress` nên mọi hành động học làm mới tiến độ cũng làm mới tim và nhiệm vụ. */
const KEY = ['progress', 'game'];

export function useGame() {
  return useQuery({ queryKey: KEY, queryFn: ({ signal }) => apiFetch<GameState>('/api/v1/game', { signal }) });
}

export function useClaimQuest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) =>
      apiFetch<GameState>(`/api/v1/game/quests/${code}/claim`, { method: 'POST' }),
    onSuccess: (state) => {
      qc.setQueryData(KEY, state);
      void qc.invalidateQueries({ queryKey: ['progress', 'overview'] });
    },
  });
}
