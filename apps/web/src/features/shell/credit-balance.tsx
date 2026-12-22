'use client';

import Link from 'next/link';
import { creditText } from '@/features/credits/credit-text';
import { useCredits } from '@/features/credits/credits-api';

/** Số dư credit và đường nạp, trong menu tài khoản (ADR 012). */
export function CreditBalance({ onNavigate }: { onNavigate?: () => void }) {
  const { data } = useCredits();
  return (
    <div className="flex items-baseline justify-between gap-2">
      <p className="text-sm font-semibold tabular-nums text-fg">
        {data ? creditText(data.balance) : '… credit'}
      </p>
      <Link
        href="/pricing"
        onClick={onNavigate}
        className="-my-2 inline-flex min-h-11 items-center rounded-md text-xs font-medium text-accent underline underline-offset-2 hover:no-underline focus-ring md:my-0 md:min-h-0"
      >
        Nạp credit
      </Link>
    </div>
  );
}
