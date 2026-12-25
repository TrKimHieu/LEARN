import { confirmAction } from '@/lib/dialog';
import { tr } from '@/i18n';

export const confirmRemoveDownload = () =>
  confirmAction({
    title: tr('Xoá bản tải của khoá học?'),
    message: tr('Khoá học vẫn còn, nhưng khi mất mạng sẽ không học được.'),
    confirmLabel: tr('Xoá'),
  });
