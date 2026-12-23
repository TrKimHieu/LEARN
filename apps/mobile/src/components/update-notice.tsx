import { OncePopup } from '@/components/once-popup';
import { useServerMeta } from '@/lib/server-meta';

/** App cũ hơn bản tối thiểu máy chủ còn hỗ trợ (`GET /meta`). Không hiện gì khi app còn hợp lệ. */
export function UpdateNotice() {
  const { outdated, meta } = useServerMeta();
  if (!outdated || !meta) return null;
  return (
    <OncePopup
      id={`update.${meta.minMobileVersion}`}
      icon="alert"
      title="Có phiên bản mới"
      message="Bản đang dùng đã cũ, một số màn có thể lỗi. Hãy cập nhật ứng dụng."
    />
  );
}
