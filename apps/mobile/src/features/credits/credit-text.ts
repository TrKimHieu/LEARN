import type { CreditOrder, CreditTransaction } from '@/contracts';

/** 20000 → "20.000đ". Hermes không có đủ `Intl` nên tự chèn dấu chấm. */
export const vnd = (amount: number): string => `${dots(amount)}đ`;

export function dots(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** 45600 → "45,6k", 1250000 → "1,2tr". Làm tròn xuống để không báo dư hơn số thật. */
export function compactCredits(n: number): string {
  const [unit, suffix] = n >= 1_000_000 ? [1_000_000, 'tr'] : n >= 1000 ? [1000, 'k'] : [1, ''];
  return `${String(Math.floor((n / unit) * 10) / 10).replace('.', ',')}${suffix}`;
}

/** 5000 → "5.000 credit". */
export const creditText = (n: number): string => `${dots(n)} credit`;

const ACTION: Record<string, string> = {
  COURSE: 'Tạo khoá học',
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
