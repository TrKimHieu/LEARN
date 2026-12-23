import { confirmAction } from '@/lib/dialog';

export const confirmRemoveDownload = () =>
  confirmAction({
    title: 'Xoá bản tải của khoá học?',
    message: 'Khoá học vẫn còn, nhưng khi mất mạng sẽ không học được.',
    confirmLabel: 'Xoá',
  });
