import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ChestReward, GameState } from '@/contracts';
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

export function useOpenChest(courseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (unitId: string) =>
      apiFetch<ChestReward>(`/api/v1/game/chests/${unitId}/open`, { method: 'POST' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['courses', courseId, 'path'] });
      void qc.invalidateQueries({ queryKey: ['progress'] });
    },
  });
}
