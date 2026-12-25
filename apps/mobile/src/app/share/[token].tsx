import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { EmptyState, ErrorState, LoadingState, Screen } from '@/components/ui';
import { useIsOnline } from '@/lib/offline/network';
import { useJoinShare } from '@/features/sharing/sharing-api';
import { errorText, isNotFound } from '@/lib/api-client';
import { tr } from '@/i18n';

/** Mở link chia sẻ: thêm khoá vào danh sách rồi thay bằng màn khoá học (giống web). */
export default function ShareLinkScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const join = useJoinShare();
  const started = useRef(false);
  const run = () =>
    join.mutate(token, {
      onSuccess: ({ courseId }) => router.replace(`/course/${courseId}` as Href),
    });

  useEffect(() => {
    if (started.current || !token) return;
    started.current = true;
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy một lần cho mỗi link
  }, [token]);

  // Mở link lúc mất mạng: có mạng lại thì tự vào, khỏi bấm Thử lại.
  const online = useIsOnline();
  const failed = join.isError && !isNotFound(join.error);
  useEffect(() => {
    if (online && failed) run();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ khi mạng đổi trạng thái
  }, [online]);

  return (
    <Screen>
      {isNotFound(join.error) ? (
        <EmptyState
          title={tr('Link không còn hiệu lực')}
          description={tr('Chủ khoá học có thể đã tắt link, tạo link mới hoặc xoá khoá học.')}
          action={{
            label: tr('Về khoá học của tôi'),
            onPress: () => router.replace('/'),
          }}
        />
      ) : join.isError ? (
        <ErrorState
          title={tr('Không mở được khoá học')}
          description={errorText(join.error, tr('Vui lòng thử lại.'))}
          onRetry={run}
        />
      ) : (
        <LoadingState label={tr('Đang thêm khoá học vào danh sách của bạn')} />
      )}
    </Screen>
  );
}
