import { describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({
  NODE_ENV: 'production',
  BILLING_MODE: 'demo',
  ALLOW_DEMO_CHECKOUT: false,
  APP_URL: 'https://learn.test',
}));
vi.mock('../../../../environment', () => ({ env }));

import { BillingService } from '../billing.service';

describe('demo checkout', () => {
  it('bị từ chối trên production khi chưa cho phép: không ai tự lấy gói trả phí', async () => {
    const plans = { findByCode: vi.fn() };
    const service = new BillingService({} as never, plans as never, {} as never, {} as never);
    await expect(service.checkout('u1', 'PRO')).rejects.toMatchObject({ status: 403 });
    expect(plans.findByCode).not.toHaveBeenCalled();
  });
});
