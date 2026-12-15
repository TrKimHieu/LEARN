import { PageHeader, Screen } from '@/components/ui';
import { MeCard } from '@/features/me/me-card';

/** Tab Tôi (G7 §5.6). Tiến độ theo khoá và lịch sử làm bài ở màn `progress-detail`. */
export default function MeScreen() {
  return (
    <Screen topInset>
      <PageHeader title="Tôi" />
      <MeCard />
    </Screen>
  );
}
