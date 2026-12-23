import { confirmAction } from '@/lib/dialog';

/** Còn xếp hàng thì huỷ được hoàn credit; AI đã chạy thì không, nên phải nói trước khi huỷ. */
export function confirmStopAi(status: string | undefined): Promise<boolean> {
  return confirmAction({
    title: 'Dừng tạo?',
    message:
      status === 'QUEUED'
        ? 'Credit sẽ được hoàn lại.'
        : 'AI đã bắt đầu nên credit không được hoàn.',
    confirmLabel: 'Dừng',
    cancelLabel: 'Tạo tiếp',
  });
}
