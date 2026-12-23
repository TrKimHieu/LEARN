import Link from 'next/link';
import { InlineError } from '@/components/ui';
import { ApiClientError, errorText } from '@/lib/api-client';

/** Lỗi khi bắt đầu sinh bằng AI; thiếu credit thì có luôn đường nạp. */
export function GenerateError({
  error,
  fallback,
  className,
}: {
  error: unknown;
  fallback: string;
  className?: string;
}) {
  const short = error instanceof ApiClientError && error.code === 'INSUFFICIENT_CREDITS';
  return (
    <InlineError className={className}>
      {errorText(error, fallback)}{' '}
      {short && (
        <Link href="/pricing" className="font-semibold underline underline-offset-2 focus-ring">
          Nạp credit
        </Link>
      )}
    </InlineError>
  );
}
