import { useQuery } from '@tanstack/react-query';
import { isRunningInExpoGo } from 'expo';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { Button, Card, ErrorState, InlineError, Txt } from '@/components/ui';
import type { SharePreview } from '@/contracts';
import { apiFetch, errorText, isNotFound } from '@/lib/api-client';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import {
  NEARBY_SERVICE_UUID,
  advertiseOptions,
  shareTokenFromDevice,
  shareTokenFromUrl,
} from './nearby-packet';
import { tr } from '@/i18n';

type Ble = typeof import('munim-bluetooth');
// Nạp muộn: web và Jest không có module native.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ble = (): Ble | null => (Platform.OS === 'web' ? null : require('munim-bluetooth'));

const OFF_TEXT = tr(
  'Chưa bật được Bluetooth. Hãy bật Bluetooth và cho phép quyền "Thiết bị ở gần".',
);
const NO_ADVERTISE = tr('Máy này không chia sẻ ở gần được. Hãy dùng Gửi link.');
// Thư viện im lặng khi máy không có bộ phát BLE: không có sự kiện nào sau chừng này thì báo lỗi.
const START_TIMEOUT_MS = 5000;
// Dò lâu chừng này mà chưa thấy máy nào thì nói rõ, không để vòng xoay quay mãi.
const QUIET_MS = 15000;

/** Xin quyền và kiểm Bluetooth đang bật; trả về module hoặc ném lỗi có lời nhắn cho người dùng. */
async function readyBle(perms: ('scan' | 'advertise' | 'connect')[]): Promise<Ble> {
  if (isRunningInExpoGo()) throw new Error(tr('Chia sẻ ở gần cần bản cài đặt đầy đủ của app.'));
  const b = ble();
  if (!b || !(await b.requestBluetoothPermission(perms))) throw new Error(OFF_TEXT);
  if (!(await b.isBluetoothEnabled()) && !(await b.requestEnable().catch(() => false)))
    throw new Error(tr('Bluetooth đang tắt. Hãy bật Bluetooth rồi thử lại.'));
  return b;
}

/** Chủ khoá: phát link chia sẻ qua BLE cho máy ở gần (máy kia bấm “Nhận chia sẻ”). */
export function useNearbySend(url: string | null, ensureUrl: () => Promise<string>) {
  const [state, setState] = useState<'off' | 'starting' | 'on'>('off');
  const [error, setError] = useState<string | null>(null);
  const token = url ? shareTokenFromUrl(url) : null;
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
          b.addEventListener('advertisingStartFailed', () => fail(NO_ADVERTISE)),
        );
        const timer = setTimeout(() => {
          if (!started) fail(NO_ADVERTISE);
        }, START_TIMEOUT_MS);
        removers.push(() => clearTimeout(timer));
        b.startAdvertising(advertiseOptions(token, Platform.OS));
      } catch (e) {
        fail(errorText(e, OFF_TEXT));
      }
    })();
    return () => {
      cancelled = true;
      removers.forEach((r) => r());
      b?.stopAdvertising();
    };
  }, [wanted, token]);

  const stop = () => setState('off');
  const toggle = () => {
    setError(null);
    if (wanted) return stop();
    setState('starting');
    // Chưa có link thì tạo; `url` mới về là effect bên trên bắt đầu phát.
    ensureUrl().catch((e) => {
      setError(errorText(e, tr('Chưa tạo được link chia sẻ, vui lòng thử lại.')));
      stop();
    });
  };
  return {
    available: Platform.OS !== 'web' && (!url || token !== null),
    state,
    error,
    toggle,
    stop,
  };
}

/** Dò máy đang "Chia sẻ gần"; trả về các token tìm thấy. */
function useNearbyTokens() {
  const [tokens, setTokens] = useState<string[]>([]);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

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
          b.addEventListener('scanFailed', () => {
            setScanning(false);
            setError(tr('Không dò được Bluetooth. Tắt rồi bật lại Bluetooth và thử lại.'));
          }),
        );
        b.startScan({ serviceUUIDs: [NEARBY_SERVICE_UUID], scanMode: 'lowLatency' });
        setScanning(true);
      } catch (e) {
        if (!cancelled) setError(errorText(e, OFF_TEXT));
      }
    })();
    return () => {
      cancelled = true;
      removers.forEach((r) => r());
      b?.stopScan();
    };
  }, [attempt]);

  const retry = () => {
    setError(null);
    setScanning(false);
    setAttempt((n) => n + 1);
  };
  return { tokens, scanning, error, retry };
}

function FoundCourse({ token }: { token: string }) {
  const preview = useQuery({
    queryKey: ['share', token],
    queryFn: ({ signal }) => apiFetch<SharePreview>(`/api/v1/share/${token}`, { signal }),
  });
  return (
    <Card style={{ gap: space.sm }}>
      {preview.data ? (
        <>
          <Txt variant="bodyStrong">{preview.data.title}</Txt>
          <Txt variant="small" tone="subtle">
            {tr('{0} · {1} bài', preview.data.ownerName, preview.data.lessonCount)}
          </Txt>
          <Button
            label={tr('Nhận khoá học')}
            onPress={() => router.push(`/share/${token}` as Href)}
            style={{ alignSelf: 'flex-start' }}
          />
        </>
      ) : preview.isError ? (
        <InlineError>
          {isNotFound(preview.error)
            ? tr('Thấy một máy đang chia sẻ, nhưng link đã tắt hoặc đã đổi.')
            : errorText(
                preview.error,
                tr('Thấy một máy đang chia sẻ, nhưng không tải được khoá học.'),
              )}
        </InlineError>
      ) : (
        <Txt variant="body">{tr('Thấy một máy đang chia sẻ, đang tải khoá học…')}</Txt>
      )}
    </Card>
  );
}

/** Nội dung màn "Nhận chia sẻ": dò liên tục khi màn đang mở. */
export function NearbyReceive() {
  const p = usePalette();
  const { tokens, scanning, error, retry } = useNearbyTokens();
  const [quiet, setQuiet] = useState(false);
  useEffect(() => {
    if (!scanning) return;
    const t = setTimeout(() => setQuiet(true), QUIET_MS);
    return () => {
      clearTimeout(t);
      setQuiet(false);
    };
  }, [scanning]);
  return (
    <View style={{ flexGrow: 1, gap: space.md }}>
      {error ? (
        <ErrorState title={tr('Chưa dò được máy ở gần')} description={error} onRetry={retry} />
      ) : (
        tokens.length === 0 && (
          <View
            style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.md }}
          >
            <ActivityIndicator size="large" color={p.fg} />
            <Txt variant="heading" accessibilityLiveRegion="polite">
              {scanning ? tr('Đang tìm máy ở gần…') : tr('Đang bật Bluetooth…')}
            </Txt>
            {quiet && (
              <Txt tone="muted" style={{ textAlign: 'center' }}>
                {tr('Chưa thấy máy nào. Người gửi cần mở khoá học, vào Chia sẻ rồi bấm Ở gần.')}
              </Txt>
            )}
          </View>
        )
      )}
      {tokens.map((t) => (
        <FoundCourse key={t} token={t} />
      ))}
    </View>
  );
}
