'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CoursePath } from '@learn/contracts';
import { GenerateError } from '@/components/shared/generate-error';
import { Button, Card, InlineError, ProgressBar, UserText } from '@/components/ui';
import { useCostLabel } from '@/features/credits/credits-api';
import { apiFetch } from '@/lib/api-client';
import { refreshCourseData, refreshCredits } from '@/lib/query-refresh';
import { useEffect, useRef } from 'react';

const POLL_MS = 4000;

/** Chương kế tiếp chưa có bài: nút tạo kèm giá, hoặc tiến độ khi AI đang làm. */
export function NextUnit({ courseId }: { courseId: string }) {
  const client = useQueryClient();
  const costLabel = useCostLabel();
  const key = ['courses', courseId, 'path'];
  const path = useQuery({
    queryKey: key,
    queryFn: () => apiFetch<CoursePath>(`/api/v1/courses/${courseId}/path`),
    refetchInterval: (q) =>
      q.state.data?.units.some((u) => u.status === 'GENERATING') ? POLL_MS : false,
  });
  const generate = useMutation({
    mutationFn: (unitId: string) =>
      apiFetch(`/api/v1/ai/units/${unitId}/generate`, { method: 'POST' }),
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
    onSettled: () => refreshCredits(client),
  });

  const unit = path.data?.units.find((u) => u.status !== 'READY');
  const busy = unit?.status === 'GENERATING' && !unit.generation?.stuck;

  // Chương vừa tạo xong hoặc hỏng: bài mới và credit hoàn lại phải hiện ngay.
  const wasBusy = useRef(false);
  useEffect(() => {
    if (wasBusy.current && !busy) void refreshCourseData(client);
    wasBusy.current = Boolean(busy);
  }, [busy, client]);

  if (!unit) return null;
  return (
    <Card className="mx-auto max-w-md" aria-live="polite">
      <p className="font-semibold text-fg">
        <UserText>{unit.title}</UserText>
      </p>
      {busy ? (
        <ProgressBar
          className="mt-3"
          size="sm"
          value={unit.generation?.progress ?? 0}
          max={100}
          label={`Tiến độ tạo ${unit.title}`}
        />
      ) : (
        <>
          {unit.generation?.error && !generate.isError && (
            <InlineError className="mt-3">{unit.generation.error}</InlineError>
          )}
          {generate.isError && (
            <GenerateError
              className="mt-3"
              error={generate.error}
              fallback="Không tạo được chương, vui lòng thử lại."
            />
          )}
          <Button
            className="mt-3"
            loading={generate.isPending}
            onClick={() => generate.mutate(unit.id)}
          >
            {costLabel('Tạo chương', 'UNIT')}
          </Button>
        </>
      )}
    </Card>
  );
}
