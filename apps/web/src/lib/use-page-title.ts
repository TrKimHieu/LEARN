'use client';

import { useEffect } from 'react';
import { BRAND } from '@/lib/brand';

/** Trang client không dùng được `metadata` của Next; không có tiêu đề riêng thì mọi tab đều giống nhau. */
export function usePageTitle(title: string | null | undefined) {
  useEffect(() => {
    if (!title) return;
    const want = `${title} · ${BRAND.name}`;
    document.title = want;
    // Route động ([courseId], [lessonId]): Next ghi lại title mặc định của layout SAU effect
    // khi chuyển trang phía client, nên canh <head> và đặt lại nếu bị ghi đè.
    const observer = new MutationObserver(() => {
      if (document.title !== want) document.title = want;
    });
    observer.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => observer.disconnect();
  }, [title]);
}
