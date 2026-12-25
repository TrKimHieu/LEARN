import type { CreditOrder, CreditTransaction } from '@/contracts';
import { language, tr } from '@/i18n';

const [GROUP, DECIMAL, MILLION] =
  language === 'vi' ? ['.', ',', 'tr'] : language === 'fr' ? ['\u202f', ',', 'M'] : [',', '.', 'M'];

/** 20000 → "20.000đ". Hermes không có đủ `Intl` nên tự chèn dấu phân cách theo ngôn ngữ. */
export const vnd = (amount: number): string => tr('{0}đ', dots(amount));

export function dots(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, GROUP);
}

/** 45600 → "45,6k", 1250000 → "1,2tr". Làm tròn xuống để không báo dư hơn số thật. */
export function compactCredits(n: number): string {
  const [unit, suffix] = n >= 1_000_000 ? [1_000_000, MILLION] : n >= 1000 ? [1000, 'k'] : [1, ''];
  return `${String(Math.floor((n / unit) * 10) / 10).replace('.', DECIMAL)}${suffix}`;
}

/** 5000 → "5.000 credit". */
export const creditText = (n: number): string => tr('{0} credit', dots(n));

const ACTION: Record<string, string> = {
  COURSE: tr('Tạo khoá học'),
  UNIT: tr('Tạo chương'),
  FLASHCARDS: tr('Tạo thẻ'),
};

/** Tên một dòng sổ cái: "Tạo chương", "Hoàn: Tạo chương", "Nạp credit", "Điều chỉnh: lý do". */
export function transactionTitle(t: Pick<CreditTransaction, 'type' | 'note'>): string {
  const action = (t.note && ACTION[t.note]) || tr('Tạo bằng AI');
  if (t.type === 'TOPUP') return tr('Nạp credit');
  if (t.type === 'SPEND') return action;
  if (t.type === 'REFUND') return tr('Hoàn: {0}', action);
  if (t.note === 'WELCOME') return tr('Quà tài khoản mới');
  return t.note ? tr('Điều chỉnh: {0}', t.note) : tr('Điều chỉnh');
}

export const ORDER_STATUS: Record<CreditOrder['status'], string> = {
  PENDING: tr('Chờ chuyển khoản'),
  PAID: tr('Đã nạp'),
  EXPIRED: tr('Hết hạn'),
};
