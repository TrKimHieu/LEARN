import { useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import type { RecordReadingInput } from '@/contracts';
import { apiFetch } from '@/lib/api-client';
import { queueOrSend } from '@/lib/offline/outbox';
import { readingClock } from './reading-clock';

const PATH = '/api/v1/progress/readings';
/** Mở nhầm rồi thoát ngay thì không tính là đọc. */
const MIN_MS = 5_000;

/** Tính thời gian đọc bài khi màn đang mở và app ở trước mặt. Trả hàm gọi mỗi lần chạm màn hình. */
export function useReadingTime(active: boolean): () => void {
  const qc = useQueryClient();
  const [clock] = useState(readingClock);

  useFocusEffect(
    useCallback(() => {
      if (!active) return;
      const send = () => {
        const durationMs = clock.stop(Date.now());
        if (durationMs < MIN_MS) return;
        const body: RecordReadingInput = {
          id: randomUUID(),
          durationMs,
          readAt: new Date().toISOString(),
        };
        queueOrSend({ method: 'POST', path: PATH, body, eventId: body.id }, () =>
          apiFetch(PATH, { method: 'POST', body }),
        )
          .then(() => qc.invalidateQueries({ queryKey: ['progress'] }))
          // Không ghi được phút đọc thì thôi, không chen ngang việc học.
          .catch(() => {});
      };
      clock.start(Date.now());
      const sub = AppState.addEventListener('change', (s) =>
        s === 'active' ? clock.start(Date.now()) : send(),
      );
      return () => {
        sub.remove();
        send();
      };
    }, [active, clock, qc]),
  );

  return useCallback(() => clock.touch(Date.now()), [clock]);
}
