import type { CreditOrder, CreditTransaction } from '@learn/contracts';

export const dots = (n: number): string => n.toLocaleString('vi-VN');

export const vnd = (amount: number): string => `${dots(amount)}đ`;

/** 5000 → "5.000 credit". */
export const creditText = (n: number): string => `${dots(n)} credit`;

const ACTION: Record<string, string> = {
  COURSE: 'Tạo khóa học',
  UNIT: 'Tạo chương',
  FLASHCARDS: 'Tạo thẻ',
};

/** Tên một dòng sổ cái: "Tạo chương", "Hoàn: Tạo chương", "Nạp credit", "Điều chỉnh: lý do". */
export function transactionTitle(t: Pick<CreditTransaction, 'type' | 'note'>): string {
  const action = (t.note && ACTION[t.note]) || 'Tạo bằng AI';
  if (t.type === 'TOPUP') return 'Nạp credit';
  if (t.type === 'SPEND') return action;
  if (t.type === 'REFUND') return `Hoàn: ${action}`;
  if (t.note === 'WELCOME') return 'Quà tài khoản mới';
  return t.note ? `Điều chỉnh: ${t.note}` : 'Điều chỉnh';
}

export const ORDER_STATUS: Record<CreditOrder['status'], string> = {
  PENDING: 'Chờ chuyển khoản',
  PAID: 'Đã nạp',
  EXPIRED: 'Hết hạn',
};

/** Còn xếp hàng thì huỷ được hoàn credit; AI đã chạy thì không, nên phải nói trước khi huỷ. */
export function confirmStopAi(status: string | undefined): boolean {
  return window.confirm(
    status === 'QUEUED'
      ? 'Dừng tạo? Credit sẽ được hoàn lại.'
      : 'Dừng tạo? AI đã bắt đầu nên credit không được hoàn.',
  );
}
