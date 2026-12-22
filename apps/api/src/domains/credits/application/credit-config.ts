import type { CreditAction, CreditPackage } from '@learn/contracts';

/** Giá từng thao tác AI. 1 credit = 1đ. Xem docs/CREDIT_DESIGN.md. */
export const CREDIT_COSTS: Record<CreditAction, number> = {
  COURSE: 5_000,
  UNIT: 3_000,
  FLASHCARDS: 2_000,
};

/** Tặng một lần khi tài khoản mới xác minh email. */
export const WELCOME_CREDITS = 10_000;

export const CREDIT_PACKAGES: CreditPackage[] = [
  { code: 'P20', credits: 20_000, amountVnd: 20_000 },
  { code: 'P50', credits: 55_000, amountVnd: 50_000 },
  { code: 'P100', credits: 120_000, amountVnd: 100_000 },
  { code: 'P200', credits: 260_000, amountVnd: 200_000 },
];

export const ORDER_TTL_MS = 24 * 3600 * 1000;
