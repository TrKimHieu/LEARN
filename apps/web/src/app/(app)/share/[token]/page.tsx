'use client';

import { use, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui';
import { useJoinShare } from '@/features/sharing/sharing-api';
import { errorText, isNotFoundError } from '@/lib/api-client';
import { usePageTitle } from '@/lib/use-page-title';

/** Mở link chia sẻ: tự thêm khoá vào danh sách rồi chuyển tới khoá học (không có bước xác nhận). */
export default function ShareLinkPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  usePageTitle('Mở khoá học được chia sẻ');
  const join = useJoinShare();
  const router = useRouter();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    join.mutate(token, { onSuccess: ({ courseId }) => router.replace(`/courses/${courseId}`) });
  }, [join, router, token]);

  if (isNotFoundError(join.error) || (join.error && !/^[A-Za-z0-9_-]{22,64}$/.test(token))) {
    return (
      <EmptyState
        title="Link không còn hiệu lực"
        description="Chủ khoá học có thể đã tắt link, tạo link mới hoặc xoá khoá học."
        action={{ label: 'Về khoá học của tôi', onClick: () => router.push('/courses') }}
      />
    );
  }
  if (join.isError) {
    return (
      <ErrorState
        title="Không mở được khoá học"
        description={errorText(join.error, 'Vui lòng thử lại.')}
        onRetry={() =>
          join.mutate(token, {
            onSuccess: ({ courseId }) => router.replace(`/courses/${courseId}`),
          })
        }
      />
    );
  }
  return <LoadingState rows={2} label="Đang thêm khoá học vào danh sách của bạn" />;
}
