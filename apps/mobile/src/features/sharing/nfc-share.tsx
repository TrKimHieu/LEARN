import { isRunningInExpoGo } from 'expo';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { Button, InlineError, Txt } from '@/components/ui';
import { errorText } from '@/lib/api-client';
import { space } from '@/theme/tokens';
import { nfcErrorText, nfcShareUri, nfcTagProblem, shareTokenFromUris } from './nfc-packet';

type Nfc = typeof import('react-native-nfc-manager');
// Nạp muộn: web và Jest không có module native. iOS cần entitlement riêng nên chỉ bật Android.
// Expo Go không có module này: nạp vào là văng cả màn Khoá học.
const nfc = (): Nfc | null =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Platform.OS === 'android' && !isRunningInExpoGo() ? require('react-native-nfc-manager') : null;

/** Người dùng tự bấm Huỷ: thư viện ném `UserCancel` không kèm chữ nào, phải nhận theo loại lỗi. */
const isCancel = (e: unknown) => e instanceof nfc()!.NfcError.UserCancel;

/** Rời màn lúc đang chờ thẻ thì thôi chờ: chạm thẻ sau đó không được ghi hay mở khoá học nữa. */
function useStopOnLeave(waiting: boolean) {
  useEffect(() => {
    if (!waiting) return;
    return () =>
      void nfc()
        ?.default.cancelTechnologyRequest()
        .catch(() => {});
  }, [waiting]);
}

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
export function useNfcWrite(url: string | null, ensureUrl: () => Promise<string>) {
  const [state, setState] = useState<'idle' | 'waiting' | 'done'>('idle');
  useStopOnLeave(state === 'waiting');
  const [error, setError] = useState<string | null>(null);

  const toggle = async () => {
    if (state === 'waiting') {
      await nfc()!
        .default.cancelTechnologyRequest()
        .catch(() => {});
      return;
    }
    setError(null);
    setState('waiting');
    let uri: string | null;
    try {
      uri = nfcShareUri(await ensureUrl());
    } catch (e) {
      setError(errorText(e, 'Chưa tạo được link chia sẻ, vui lòng thử lại.'));
      setState('idle');
      return;
    }
    try {
      await writeUri(uri!);
      setState('done');
    } catch (e) {
      // Tự bấm Huỷ thì không phải lỗi.
      if (!isCancel(e)) setError(nfcErrorText(e));
      setState('idle');
    }
  };

  return {
    available: nfc() !== null && (!url || nfcShareUri(url) !== null),
    state,
    error,
    toggle: () => void toggle(),
  };
}

async function readUris(): Promise<string[]> {
  const { default: NfcManager, NfcTech, Ndef } = nfc()!;
  if (!(await NfcManager.isSupported())) throw new Error('not supported');
  await NfcManager.start();
  if (!(await NfcManager.isEnabled())) throw new Error('disabled');
  try {
    await NfcManager.requestTechnology(NfcTech.Ndef);
    const records = (await NfcManager.getTag())?.ndefMessage ?? [];
    return records
      .filter((r) => Ndef.isType(r, Ndef.TNF_WELL_KNOWN, Ndef.RTD_URI))
      .map((r) => Ndef.uri.decodePayload(new Uint8Array(r.payload)));
  } finally {
    await NfcManager.cancelTechnologyRequest().catch(() => {});
  }
}

/** Người nhận: chạm thẻ đã ghi link chia sẻ để mở khoá học. */
export function NfcReceiveButton() {
  const [waiting, setWaiting] = useState(false);
  useStopOnLeave(waiting);
  const [error, setError] = useState<string | null>(null);
  if (!nfc()) return null;

  const start = async () => {
    setError(null);
    setWaiting(true);
    try {
      const token = shareTokenFromUris(await readUris());
      if (token) router.push(`/share/${token}` as Href);
      else setError('Thẻ này không chứa link chia sẻ khoá học LEARN.');
    } catch (e) {
      if (!isCancel(e))
        setError(nfcErrorText(e).replace('Ghi thẻ', 'Đọc thẻ').replace('ghi thẻ', 'đọc thẻ'));
    } finally {
      setWaiting(false);
    }
  };

  return (
    <View style={{ gap: space.sm }}>
      <Button
        label={waiting ? 'Huỷ đọc thẻ' : 'Nhận từ thẻ NFC'}
        icon={waiting ? 'stop' : undefined}
        variant="secondary"
        onPress={() =>
          waiting
            ? void nfc()!
                .default.cancelTechnologyRequest()
                .catch(() => {})
            : void start()
        }
        style={{ alignSelf: 'flex-start' }}
      />
      {waiting && (
        <Txt variant="small" tone="subtle" accessibilityLiveRegion="polite">
          Chạm thẻ NFC vào mặt sau máy và giữ yên.
        </Txt>
      )}
      {error && <InlineError>{error}</InlineError>}
    </View>
  );
}
