import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { Button, Card, InlineError, Txt } from '@/components/ui';
import type { SharePreview } from '@/contracts';
import { apiFetch, errorText, isNotFound } from '@/lib/api-client';
import { space } from '@/theme/tokens';
import {
  NEARBY_SERVICE_UUID,
  advertiseOptions,
  shareTokenFromDevice,
  shareTokenFromUrl,
} from './nearby-packet';

type Ble = typeof import('munim-bluetooth');
// Nạp muộn: web và Jest không có module native.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ble = (): Ble | null => (Platform.OS === 'web' ? null : require('munim-bluetooth'));

const OFF_TEXT = 'Chưa bật được Bluetooth. Hãy bật Bluetooth và cho phép quyền "Thiết bị ở gần".';
// Thư viện im lặng khi máy không có bộ phát BLE: không có sự kiện nào sau chừng này thì báo lỗi.
const START_TIMEOUT_MS = 5000;

/** Xin quyền và kiểm Bluetooth đang bật; trả về module hoặc ném lỗi có lời nhắn cho người dùng. */
async function readyBle(perms: ('scan' | 'advertise' | 'connect')[]): Promise<Ble> {
  const b = ble();
  if (!b || !(await b.requestBluetoothPermission(perms))) throw new Error(OFF_TEXT);
  if (!(await b.isBluetoothEnabled()) && !(await b.requestEnable().catch(() => false)))
    throw new Error('Bluetooth đang tắt. Hãy bật Bluetooth rồi thử lại.');
  return b;
}

/** Chủ khoá: phát link chia sẻ qua BLE cho máy ở gần (máy kia bấm “Nhận chia sẻ”). */
export function NearbySendButton({ url }: { url: string }) {
  const [state, setState] = useState<'off' | 'starting' | 'on'>('off');
  const [error, setError] = useState<string | null>(null);
  const token = shareTokenFromUrl(url);
  const wanted = state !== 'off';

  useEffect(() => {
    if (!wanted || !token) return;
    let b: Ble | undefined;
    let cancelled = false;
    let started = false;
    const removers: (() => void)[] = [];
    const fail = (message: string) => {
      if (cancelled) return;
      setError(message);
      setState('off');
    };
    void (async () => {
      try {
        b = await readyBle(['advertise', 'connect']);
        if (cancelled) return;
        removers.push(
          b.addEventListener('advertisingStarted', () => {
            started = true;
            if (!cancelled) setState('on');
          }),
          b.addEventListener('advertisingStartFailed', (e) =>
            fail(`Máy này không phát được Bluetooth (${e.message ?? e.error ?? e.errorCode}).`),
          ),
        );
        const timer = setTimeout(() => {
          if (!started) fail('Máy này không phát được Bluetooth (không có phản hồi).');
        }, START_TIMEOUT_MS);
        removers.push(() => clearTimeout(timer));
        b.startAdvertising(advertiseOptions(token, Platform.OS));
      } catch (e) {
        fail(e instanceof Error && e.message ? e.message : OFF_TEXT);
      }
    })();
    return () => {
      cancelled = true;
      removers.forEach((r) => r());
      b?.stopAdvertising();
    };
  }, [wanted, token]);

  if (!token || Platform.OS === 'web') return null;
  return (
    <View style={{ gap: space.sm }}>
      <Button
        label={wanted ? 'Dừng chia sẻ gần' : 'Chia sẻ gần'}
        icon={wanted ? 'stop' : 'users'}
        variant="secondary"
        loading={state === 'starting'}
        onPress={() => {
          setError(null);
          setState(wanted ? 'off' : 'starting');
        }}
        style={{ alignSelf: 'flex-start' }}
      />
      {state === 'on' && (
        <Txt variant="small" tone="subtle" accessibilityLiveRegion="polite">
          Đang phát qua Bluetooth. Máy ở gần mở tab Khoá học, bấm “Nhận chia sẻ”. Giữ màn hình này
          mở.
        </Txt>
      )}
      {error && <InlineError>{error}</InlineError>}
    </View>
  );
}

/** Dò máy đang "Chia sẻ gần"; trả về các token tìm thấy. */
function useNearbyTokens() {
  const [tokens, setTokens] = useState<string[]>([]);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let b: Ble | undefined;
    let cancelled = false;
    const removers: (() => void)[] = [];
    void (async () => {
      try {
        b = await readyBle(['scan', 'connect']);
        if (cancelled) return;
        removers.push(
          b.addScanResultsListener((devices) => {
            const found = devices.map(shareTokenFromDevice).filter((t): t is string => !!t);
            setTokens((prev) => {
              const next = [...new Set([...prev, ...found])];
              return next.length === prev.length ? prev : next;
            });
          }),
          b.addEventListener('scanFailed', (e) => {
            setScanning(false);
            setError(`Không dò được Bluetooth (${e.message}).`);
          }),
        );
        b.startScan({ serviceUUIDs: [NEARBY_SERVICE_UUID], scanMode: 'lowLatency' });
        setScanning(true);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error && e.message ? e.message : OFF_TEXT);
      }
    })();
    return () => {
      cancelled = true;
      removers.forEach((r) => r());
      b?.stopScan();
    };
  }, []);

  return { tokens, scanning, error };
}

function FoundCourse({ token }: { token: string }) {
  const preview = useQuery({
    queryKey: ['share', token],
    queryFn: () => apiFetch<SharePreview>(`/api/v1/share/${token}`),
  });
  return (
    <Card style={{ gap: space.sm }}>
      {preview.data ? (
        <>
          <Txt variant="bodyStrong">{preview.data.title}</Txt>
          <Txt variant="small" tone="subtle">
            {`${preview.data.ownerName} · ${preview.data.lessonCount} bài`}
          </Txt>
          <Button
            label="Nhận khoá học"
            onPress={() => router.push(`/share/${token}` as Href)}
            style={{ alignSelf: 'flex-start' }}
          />
        </>
      ) : preview.isError ? (
        <InlineError>
          {isNotFound(preview.error)
            ? 'Thấy một máy đang chia sẻ, nhưng link đã tắt hoặc đã đổi.'
            : errorText(preview.error, 'Thấy một máy đang chia sẻ, nhưng không tải được khoá học.')}
        </InlineError>
      ) : (
        <Txt variant="body">Thấy một máy đang chia sẻ, đang tải khoá học…</Txt>
      )}
    </Card>
  );
}

/** Nội dung màn "Nhận chia sẻ": dò liên tục khi màn đang mở. */
export function NearbyReceive() {
  const { tokens, scanning, error } = useNearbyTokens();
  return (
    <View style={{ gap: space.md }}>
      <Txt variant="small" tone="subtle">
        Đặt hai máy gần nhau. Máy chủ khoá học bấm “Chia sẻ gần” trong trang khoá học.
      </Txt>
      {error ? (
        <InlineError>{error}</InlineError>
      ) : (
        tokens.length === 0 && (
          <Txt variant="body" accessibilityLiveRegion="polite">
            {scanning
              ? 'Đang dò Bluetooth, chưa thấy máy nào đang chia sẻ…'
              : 'Đang bật Bluetooth…'}
          </Txt>
        )
      )}
      {tokens.map((t) => (
        <FoundCourse key={t} token={t} />
      ))}
    </View>
  );
}
