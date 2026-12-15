import { Screen } from '@/components/ui';
import { NearbyReceive } from '@/features/sharing/nearby-share';

/** Nhận khoá học từ máy ở gần đang "Chia sẻ gần" (BLE). */
export default function NearbyShareScreen() {
  return (
    <Screen>
      <NearbyReceive />
    </Screen>
  );
}
