import type { Metadata } from 'next';
import { VerifyEmailView } from '@/features/auth/verify-email-view';

export const metadata: Metadata = {
  title: 'Xác minh email',
};

export default function VerifyEmailPage() {
  return <VerifyEmailView />;
}
