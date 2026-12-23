import { randomInt, timingSafeEqual } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import {
  InsufficientCreditsError,
  moveCredits,
  newId,
  refundJobCredits,
  type CreditOrder as CreditOrderRow,
  type Prisma,
} from '@learn/db';
import type {
  AdminAdjustCreditsInput,
  AdminCreditOrder,
  CreditAction,
  CreditOrder,
  CreditOrderDetail,
  CreditPricing,
  CreditsResponse,
  CreditTransactionPage,
} from '@learn/contracts';
import { z } from 'zod';
import { ApiError } from '../../../core/exceptions/errors';
import { env } from '../../../environment';
import { PrismaService } from '../../../infra/services';
import { CREDIT_COSTS, CREDIT_PACKAGES, ORDER_TTL_MS, WELCOME_CREDITS } from './credit-config';

/** Bỏ ký tự dễ nhầm (0/O, 1/I/L) vì có người gõ tay nội dung chuyển khoản. */
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const ORDER_CODE = /LEARN([23456789A-HJKMNP-Z]{8})/i;
const PAGE_SIZE = 30;

const sepayEventSchema = z.object({
  id: z.union([z.number(), z.string()]).transform(String),
  content: z.string().nullish(),
  transferType: z.string(),
  transferAmount: z.coerce.number(),
  referenceCode: z.string().nullish(),
});

/** Mã đơn trong nội dung chuyển khoản; ngân hàng hay chèn thêm chữ và đổi hoa thường quanh mã. */
export function orderCodeFrom(content: string): string | null {
  const m = ORDER_CODE.exec(content);
  return m ? `LEARN${m[1]!.toUpperCase()}` : null;
}

@Injectable()
export class CreditsService {
  private readonly logger = new Logger(CreditsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Gọi trong transaction xác minh email; `refKey` chặn tặng lần hai. */
  grantWelcome(tx: Prisma.TransactionClient, userId: string): Promise<boolean> {
    return moveCredits(tx, {
      userId,
      type: 'ADJUST',
      amount: WELCOME_CREDITS,
      refKey: `welcome:${userId}`,
      note: 'WELCOME',
    });
  }

  pricing(): CreditPricing {
    return { costs: CREDIT_COSTS, packages: CREDIT_PACKAGES };
  }

  async overview(userId: string): Promise<CreditsResponse> {
    const account = await this.prisma.client.creditAccount.findUnique({ where: { userId } });
    return {
      balance: account?.balance ?? 0,
      costs: CREDIT_COSTS,
      packages: CREDIT_PACKAGES,
      topUpEnabled: this.topUpEnabled(),
      mode: env.BILLING_MODE,
    };
  }

  async transactions(userId: string, cursor?: string): Promise<CreditTransactionPage> {
    // id là UUID v7 nên thứ tự id cũng là thứ tự thời gian.
    const rows = await this.prisma.client.creditTransaction.findMany({
      where: { userId, ...(cursor ? { id: { lt: cursor } } : {}) },
      orderBy: { id: 'desc' },
      take: PAGE_SIZE + 1,
    });
    const items = rows.slice(0, PAGE_SIZE);
    return {
      items: items.map((t) => ({
        id: t.id,
        type: t.type,
        amount: t.amount,
        balanceAfter: t.balanceAfter,
        note: t.note,
        createdAt: t.createdAt.toISOString(),
      })),
      nextCursor: rows.length > PAGE_SIZE ? items[items.length - 1]!.id : null,
    };
  }

  /** Tạo job và trừ credit trong một transaction: không đủ credit thì job cũng không tồn tại. */
  async charge<T extends { id: string }>(
    userId: string,
    action: CreditAction,
    createJob: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.client.$transaction(async (tx) => {
        const job = await createJob(tx);
        await moveCredits(tx, {
          userId,
          type: 'SPEND',
          amount: -CREDIT_COSTS[action],
          refKey: `spend:${job.id}`,
          note: action,
        });
        return job;
      });
    } catch (e) {
      if (e instanceof InsufficientCreditsError) throw ApiError.credits(e.required, e.balance);
      throw e;
    }
  }

  /** Hàng đợi không nhận job: đóng job và hoàn credit, nếu không người dùng mất tiền cho job không bao giờ chạy. */
  async failUnqueuedJob(jobId: string): Promise<void> {
    await this.prisma.client.$transaction(async (tx) => {
      const failed = await tx.aIJob.updateMany({
        where: { id: jobId, status: 'QUEUED' },
        data: {
          status: 'FAILED',
          finishedAt: new Date(),
          error: { code: 'QUEUE_UNAVAILABLE', message: 'Máy chủ đang bận. Vui lòng thử lại.' },
        },
      });
      if (failed.count > 0) await refundJobCredits(tx, jobId);
    });
  }

  // ─── Đơn nạp ─────────────────────────────────────────────────────────

  async createOrder(userId: string, packageCode: string): Promise<CreditOrderDetail> {
    if (!this.topUpEnabled()) throw ApiError.forbidden('Chưa mở nạp credit.');
    const pack = CREDIT_PACKAGES.find((p) => p.code === packageCode);
    if (!pack) throw ApiError.notFound('Không có gói credit này.');

    // Đơn cùng gói còn hơn nửa hạn thì dùng lại, để bấm nhiều lần không sinh nhiều mã chuyển khoản.
    const open = await this.prisma.client.creditOrder.findFirst({
      where: {
        userId,
        packageCode,
        credits: pack.credits,
        amountVnd: pack.amountVnd,
        status: 'PENDING',
        expiresAt: { gt: new Date(Date.now() + ORDER_TTL_MS / 2) },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (open) return this.orderDetail(open);

    const code = `LEARN${Array.from({ length: 8 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('')}`;
    return this.orderDetail(
      await this.prisma.client.creditOrder.create({
        data: {
          id: newId(),
          userId,
          code,
          packageCode,
          credits: pack.credits,
          amountVnd: pack.amountVnd,
          expiresAt: new Date(Date.now() + ORDER_TTL_MS),
        },
      }),
    );
  }

  async listOrders(userId: string): Promise<{ orders: CreditOrder[] }> {
    const rows = await this.prisma.client.creditOrder.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return { orders: rows.map(orderView) };
  }

  async getOrder(userId: string, id: string): Promise<CreditOrderDetail> {
    return this.orderDetail(await this.ownedOrder(userId, id));
  }

  /** Chỉ ở chế độ demo: coi như đã nhận tiền. */
  async payDemo(userId: string, id: string): Promise<CreditOrderDetail> {
    if (env.BILLING_MODE !== 'demo' || !this.topUpEnabled())
      throw ApiError.forbidden('Không hỗ trợ thanh toán thử nghiệm.');
    const order = await this.ownedOrder(userId, id);
    if (orderView(order).status === 'EXPIRED') throw ApiError.conflict('Đơn nạp đã hết hạn.');
    await this.prisma.client.$transaction((tx) => this.settle(tx, order.id, 'DEMO'));
    return this.getOrder(userId, id);
  }

  /**
   * Biến động số dư từ SePay. Ghi sự kiện và cộng credit trong một transaction: lỗi giữa chừng thì
   * rollback cả hai và SePay gửi lại. Sự kiện không dùng được vẫn lưu lại kèm lý do cho admin.
   */
  async handleSepay(authorization: string | undefined, body: unknown): Promise<void> {
    if (!env.SEPAY_API_KEY || !safeEqual(authorization ?? '', `Apikey ${env.SEPAY_API_KEY}`))
      throw ApiError.unauthenticated('Sai khoá webhook.');
    const parsed = sepayEventSchema.safeParse(body);
    if (!parsed.success) throw ApiError.badRequest('Dữ liệu webhook không hợp lệ.');
    const event = parsed.data;
    if (event.transferType !== 'in') return;

    await this.prisma.client.$transaction(async (tx) => {
      const inserted = await tx.paymentEvent.createMany({
        data: [
          {
            id: newId(),
            provider: 'SEPAY',
            eventId: event.id,
            type: 'transfer.in',
            payload: body as Prisma.InputJsonValue,
          },
        ],
        skipDuplicates: true,
      });
      if (inserted.count === 0) return;
      const code = orderCodeFrom(event.content ?? '');
      const order = code ? await tx.creditOrder.findUnique({ where: { code } }) : null;
      let error: string | null = null;
      if (!order) error = 'ORDER_NOT_FOUND';
      else if (event.transferAmount < order.amountVnd) error = 'UNDERPAID';
      else if (!(await this.settle(tx, order.id, 'SEPAY', event.referenceCode ?? event.id)))
        error = 'ALREADY_PAID';
      if (error) this.logger.warn(`SePay ${event.id}: ${error}`);
      await tx.paymentEvent.update({
        where: { provider_eventId: { provider: 'SEPAY', eventId: event.id } },
        data: { processedAt: new Date(), processError: error },
      });
    });
  }

  // ─── Quản trị ────────────────────────────────────────────────────────

  async adminOrders(status?: string): Promise<{ orders: AdminCreditOrder[] }> {
    const rows = await this.prisma.client.creditOrder.findMany({
      where: status === 'PAID' || status === 'PENDING' ? { status } : {},
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { user: { select: { email: true } } },
    });
    return {
      orders: rows.map((o) => ({
        ...orderView(o),
        userId: o.userId,
        email: o.user.email,
        paidVia: o.paidVia,
      })),
    };
  }

  /** Tiền đã về nhưng nội dung chuyển khoản sai: admin đối chiếu sao kê rồi xác nhận tay. */
  async adminSettle(adminId: string, orderId: string): Promise<{ ok: true }> {
    await this.prisma.client.$transaction(async (tx) => {
      const order = await tx.creditOrder.findUnique({ where: { id: orderId } });
      if (!order) throw ApiError.notFound('Không tìm thấy đơn nạp.');
      if (!(await this.settle(tx, orderId, 'ADMIN')))
        throw ApiError.conflict('Đơn này đã được thanh toán.');
      await this.audit(tx, adminId, 'credit_order.settle', 'CreditOrder', orderId, {
        userId: order.userId,
        credits: order.credits,
        amountVnd: order.amountVnd,
      });
    });
    return { ok: true };
  }

  async adminAdjust(
    adminId: string,
    userId: string,
    input: AdminAdjustCreditsInput,
  ): Promise<{ balance: number }> {
    try {
      return await this.prisma.client.$transaction(async (tx) => {
        const user = await tx.user.findFirst({
          where: { id: userId, deletedAt: null },
          select: { id: true },
        });
        if (!user) throw ApiError.notFound('Không tìm thấy người dùng.');
        const moved = await moveCredits(tx, {
          userId,
          type: 'ADJUST',
          amount: input.amount,
          refKey: `adjust:${input.requestId}`,
          note: input.note,
        });
        if (moved)
          await this.audit(tx, adminId, 'credit.adjust', 'User', userId, {
            amount: input.amount,
            note: input.note,
          });
        const account = await tx.creditAccount.findUniqueOrThrow({ where: { userId } });
        return { balance: account.balance };
      });
    } catch (e) {
      if (e instanceof InsufficientCreditsError)
        throw ApiError.conflict(`Người dùng chỉ còn ${e.balance} credit.`);
      throw e;
    }
  }

  // ─── Nội bộ ──────────────────────────────────────────────────────────

  private topUpEnabled(): boolean {
    if (env.BILLING_MODE === 'live')
      return Boolean(env.SEPAY_API_KEY && env.BANK_CODE && env.BANK_ACCOUNT_NUMBER);
    return env.NODE_ENV !== 'production' || env.ALLOW_DEMO_CHECKOUT;
  }

  private async ownedOrder(userId: string, id: string): Promise<CreditOrderRow> {
    const order = await this.prisma.client.creditOrder.findFirst({ where: { id, userId } });
    if (!order) throw ApiError.notFound('Không tìm thấy đơn nạp.');
    return order;
  }

  /** PENDING → PAID đúng một lần rồi cộng credit. Trả `false` khi đơn đã thanh toán. */
  private async settle(
    tx: Prisma.TransactionClient,
    orderId: string,
    paidVia: 'DEMO' | 'SEPAY' | 'ADMIN',
    providerRef?: string,
  ): Promise<boolean> {
    const paid = await tx.creditOrder.updateMany({
      where: { id: orderId, status: 'PENDING' },
      data: { status: 'PAID', paidVia, providerRef, paidAt: new Date() },
    });
    if (paid.count === 0) return false;
    const order = await tx.creditOrder.findUniqueOrThrow({ where: { id: orderId } });
    return moveCredits(tx, {
      userId: order.userId,
      type: 'TOPUP',
      amount: order.credits,
      refKey: `topup:${order.id}`,
      note: order.code,
    });
  }

  private audit(
    tx: Prisma.TransactionClient,
    actorId: string,
    action: string,
    entityType: string,
    entityId: string,
    metadata: Prisma.InputJsonObject,
  ) {
    return tx.auditLog.create({
      data: { id: newId(), actorId, action, entityType, entityId, metadata },
    });
  }

  private orderDetail(row: CreditOrderRow): CreditOrderDetail {
    const order = orderView(row);
    const live = env.BILLING_MODE === 'live' && order.status === 'PENDING';
    const qr = new URLSearchParams({
      acc: env.BANK_ACCOUNT_NUMBER,
      bank: env.BANK_CODE,
      amount: String(order.amountVnd),
      des: order.code,
    });
    return {
      ...order,
      mode: env.BILLING_MODE,
      transfer: live
        ? {
            bankName: env.BANK_CODE,
            accountNumber: env.BANK_ACCOUNT_NUMBER,
            accountName: env.BANK_ACCOUNT_NAME,
            content: order.code,
            qrUrl: `https://qr.sepay.vn/img?${qr.toString()}`,
          }
        : null,
    };
  }
}

function orderView(o: CreditOrderRow): CreditOrder {
  return {
    id: o.id,
    code: o.code,
    packageCode: o.packageCode,
    credits: o.credits,
    amountVnd: o.amountVnd,
    status: o.status === 'PENDING' && o.expiresAt.getTime() < Date.now() ? 'EXPIRED' : o.status,
    expiresAt: o.expiresAt.toISOString(),
    paidAt: o.paidAt?.toISOString() ?? null,
    createdAt: o.createdAt.toISOString(),
  };
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
