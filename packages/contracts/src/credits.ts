import { z } from 'zod';

/** Thao tác AI tốn credit. COURSE: dàn ý + chương 1; UNIT: một chương tiếp theo; FLASHCARDS: một bộ thẻ nháp. */
export const creditActionSchema = z.enum(['COURSE', 'UNIT', 'FLASHCARDS']);

export const creditPackageSchema = z.object({
  code: z.string(),
  credits: z.number().int(),
  amountVnd: z.number().int(),
});

/** `GET /credits`: số dư kèm bảng giá, để client không tự giữ giá. */
export const creditsResponseSchema = z.object({
  balance: z.number().int(),
  costs: z.object({
    COURSE: z.number().int(),
    UNIT: z.number().int(),
    FLASHCARDS: z.number().int(),
  }),
  packages: z.array(creditPackageSchema),
  topUpEnabled: z.boolean(),
  mode: z.enum(['demo', 'live']),
});

/** `GET /credits/pricing`: bảng giá công khai cho người chưa đăng nhập. */
export const creditPricingSchema = creditsResponseSchema.pick({ costs: true, packages: true });
export type CreditPricing = z.infer<typeof creditPricingSchema>;

export const creditTransactionSchema = z.object({
  id: z.string(),
  type: z.enum(['TOPUP', 'SPEND', 'REFUND', 'ADJUST']),
  amount: z.number().int(),
  balanceAfter: z.number().int(),
  note: z.string().nullable(),
  createdAt: z.string(),
});

export const creditTransactionPageSchema = z.object({
  items: z.array(creditTransactionSchema),
  nextCursor: z.string().nullable(),
});

export const createCreditOrderSchema = z
  .object({ packageCode: z.string().min(1).max(20) })
  .strict();

export const creditOrderSchema = z.object({
  id: z.string(),
  code: z.string(),
  packageCode: z.string(),
  credits: z.number().int(),
  amountVnd: z.number().int(),
  status: z.enum(['PENDING', 'PAID', 'EXPIRED']),
  expiresAt: z.string(),
  paidAt: z.string().nullable(),
  createdAt: z.string(),
});

/** Chi tiết đơn. `transfer` null ở chế độ demo hoặc khi đơn không còn chờ tiền. */
export const creditOrderDetailSchema = creditOrderSchema.extend({
  mode: z.enum(['demo', 'live']),
  transfer: z
    .object({
      bankName: z.string(),
      accountNumber: z.string(),
      accountName: z.string(),
      content: z.string(),
      qrUrl: z.string(),
    })
    .nullable(),
});

export const creditOrderListSchema = z.object({ orders: z.array(creditOrderSchema) });

export type CreditAction = z.infer<typeof creditActionSchema>;
export type CreditPackage = z.infer<typeof creditPackageSchema>;
export type CreditsResponse = z.infer<typeof creditsResponseSchema>;
export type CreditTransaction = z.infer<typeof creditTransactionSchema>;
export type CreditTransactionPage = z.infer<typeof creditTransactionPageSchema>;
export type CreateCreditOrderInput = z.infer<typeof createCreditOrderSchema>;
export type CreditOrder = z.infer<typeof creditOrderSchema>;
export type CreditOrderDetail = z.infer<typeof creditOrderDetailSchema>;
