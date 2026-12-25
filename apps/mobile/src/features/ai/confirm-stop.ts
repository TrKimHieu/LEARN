import { confirmAction } from '@/lib/dialog';
import { tr } from '@/i18n';

/** Còn xếp hàng thì huỷ được hoàn credit; AI đã chạy thì không, nên phải nói trước khi huỷ. */
export function confirmStopAi(status: string | undefined): Promise<boolean> {
  return confirmAction({
    title: tr('Dừng tạo?'),
    message:
      status === 'QUEUED'
        ? tr('Credit sẽ được hoàn lại.')
        : tr('AI đã bắt đầu nên credit không được hoàn.'),
    confirmLabel: tr('Dừng'),
    cancelLabel: tr('Tạo tiếp'),
  });
}
