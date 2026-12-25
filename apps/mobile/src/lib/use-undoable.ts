import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

const UNDO_MS = 5_000;

/**
 * Xoá có hoàn tác: giữ thao tác lại vài giây rồi mới gửi, nên hoàn tác không cần máy chủ khôi phục gì
 * và lịch ôn của thẻ còn nguyên. Rời màn, đưa app xuống nền hoặc xoá mục khác thì gửi ngay.
 */
export function useUndoable<T>(commit: (item: T) => void) {
  const [pending, setPending] = useState<T | null>(null);
  const held = useRef<{ item: T; timer: ReturnType<typeof setTimeout> } | null>(null);
  const latest = useRef(commit);
  useEffect(() => {
    latest.current = commit;
  });

  const release = useCallback((send: boolean) => {
    const h = held.current;
    if (!h) return;
    clearTimeout(h.timer);
    held.current = null;
    if (send) latest.current(h.item);
    setPending(null);
  }, []);
  const add = useCallback(
    (item: T) => {
      release(true);
      held.current = { item, timer: setTimeout(() => release(true), UNDO_MS) };
      setPending(item);
    },
    [release],
  );
  const undo = useCallback(() => release(false), [release]);

  useFocusEffect(useCallback(() => () => release(true), [release]));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') release(true);
    });
    return () => sub.remove();
  }, [release]);

  return { pending, add, undo };
}
