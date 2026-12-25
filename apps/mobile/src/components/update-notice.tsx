import { OncePopup } from '@/components/once-popup';
import { useServerMeta } from '@/lib/server-meta';
import { tr } from '@/i18n';

/** App cũ hơn bản tối thiểu máy chủ còn hỗ trợ (`GET /meta`). Không hiện gì khi app còn hợp lệ. */
export function UpdateNotice() {
  const { outdated, meta } = useServerMeta();
  if (!outdated || !meta) return null;
  return (
    <OncePopup
      id={`update.${meta.minMobileVersion}`}
      icon="alert"
      title={tr('Có phiên bản mới')}
      message={tr('Bản đang dùng đã cũ, một số màn có thể lỗi. Hãy cập nhật ứng dụng.')}
    />
  );
}
