import { Screen } from '@/components/ui';
import { NearbyReceive } from '@/features/sharing/nearby-share';
import { NfcReceiveButton } from '@/features/sharing/nfc-share';

/** Nhận khoá học từ máy ở gần đang "Chia sẻ gần" (BLE) hoặc từ thẻ NFC. */
export default function NearbyShareScreen() {
  return (
    <Screen>
      <NfcReceiveButton />
      <NearbyReceive />
    </Screen>
  );
}
