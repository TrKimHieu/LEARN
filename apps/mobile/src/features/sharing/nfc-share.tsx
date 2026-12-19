import { useState } from 'react';
import { Platform, View } from 'react-native';
import { Button, InlineError, Txt } from '@/components/ui';
import { space } from '@/theme/tokens';
import { nfcErrorText, nfcShareUri, nfcTagProblem } from './nfc-packet';

type Nfc = typeof import('react-native-nfc-manager');
// Nạp muộn: web và Jest không có module native. iOS cần entitlement riêng nên chỉ bật Android.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const nfc = (): Nfc | null => (Platform.OS === 'android' ? require('react-native-nfc-manager') : null);

async function writeUri(uri: string): Promise<void> {
  const { default: NfcManager, NfcTech, Ndef } = nfc()!;
  if (!(await NfcManager.isSupported())) throw new Error('not supported');
  await NfcManager.start();
  if (!(await NfcManager.isEnabled())) throw new Error('disabled');
  try {
    const bytes = Ndef.encodeMessage([Ndef.uriRecord(uri)]);
    // NTAG215 mới mua có thể chưa định dạng NDEF: khi đó Android chỉ báo NdefFormatable.
    const tech = await NfcManager.requestTechnology([NfcTech.Ndef, NfcTech.NdefFormatable]);
    if (tech === NfcTech.NdefFormatable) {
      await NfcManager.ndefFormatableHandlerAndroid.formatNdef(bytes);
      return;
    }
    const problem = nfcTagProblem(await NfcManager.getTag(), bytes.length);
    if (problem) throw new Error(problem);
    await NfcManager.ndefHandler.writeNdefMessage(bytes);
  } finally {
    await NfcManager.cancelTechnologyRequest().catch(() => {});
  }
}

/** Chủ khoá: ghi link chia sẻ vào thẻ NFC; ai chạm thẻ là mở khoá học. */
export function NfcWriteButton({ url }: { url: string }) {
  const [state, setState] = useState<'idle' | 'waiting' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);
  const uri = nfcShareUri(url);
  if (!uri || !nfc()) return null;

  const start = async () => {
    setError(null);
    setState('waiting');
    try {
      await writeUri(uri);
      setState('done');
    } catch (e) {
      setError(nfcErrorText(e));
      setState('idle');
    }
  };

  return (
    <View style={{ gap: space.sm }}>
      <Button
        label={state === 'waiting' ? 'Huỷ ghi thẻ' : 'Ghi vào thẻ NFC'}
        icon={state === 'waiting' ? 'stop' : 'link'}
        variant="secondary"
        onPress={() =>
          state === 'waiting'
            ? void nfc()!.default.cancelTechnologyRequest().catch(() => {})
            : void start()
        }
        style={{ alignSelf: 'flex-start' }}
      />
      {state !== 'idle' && (
        <Txt variant="small" tone="subtle" accessibilityLiveRegion="polite">
          {state === 'waiting'
            ? 'Chạm thẻ NFC vào mặt sau máy và giữ yên.'
            : 'Đã ghi. Ai chạm thẻ này bằng máy Android có LEARN sẽ mở khoá học.'}
        </Txt>
      )}
      {error && <InlineError>{error}</InlineError>}
    </View>
  );
}
