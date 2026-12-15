import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { Button, Card, InlineError, Txt } from '@/components/ui';
import type { SharePreview } from '@/contracts';
import { apiFetch } from '@/lib/api-client';
import { space } from '@/theme/tokens';
import {
  NEARBY_SERVICE_UUID,
  shareTokenFromServices,
  shareTokenFromUrl,
  tokenToUuid,
} from './nearby-packet';

type Ble = typeof import('munim-bluetooth');
// Nạp muộn: web và Jest không có module native.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ble = (): Ble | null => (Platform.OS === 'web' ? null : require('munim-bluetooth'));

const OFF_TEXT = 'Chưa bật được Bluetooth. Hãy bật Bluetooth và cho phép quyền "Thiết bị ở gần".';

/** Chủ khoá: phát link chia sẻ qua BLE cho máy ở gần (máy kia bấm “Nhận chia sẻ”). */
export function NearbySendButton({ url }: { url: string }) {
  const [on, setOn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const token = shareTokenFromUrl(url);

  useEffect(() => {
    if (!on || !token) return;
    const b = ble();
    let started = false;
    void (async () => {
      try {
        if (!b || !(await b.requestBluetoothPermission(['advertise', 'connect'])))
          throw new Error();
        b.startAdvertising({ serviceUUIDs: [NEARBY_SERVICE_UUID, tokenToUuid(token)] });
        started = true;
      } catch {
        setError(OFF_TEXT);
        setOn(false);
      }
    })();
    return () => {
      if (started) b?.stopAdvertising();
    };
  }, [on, token]);

  if (!token || Platform.OS === 'web') return null;
  return (
    <View style={{ gap: space.sm }}>
      <Button
        label={on ? 'Dừng chia sẻ gần' : 'Chia sẻ gần'}
        icon={on ? 'stop' : 'users'}
        variant="secondary"
        onPress={() => {
          setError(null);
          setOn(!on);
        }}
        style={{ alignSelf: 'flex-start' }}
      />
      {on && (
        <Txt variant="small" tone="subtle">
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
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const b = ble();
    let removeListener: (() => void) | undefined;
    void (async () => {
      try {
        if (!b || !(await b.requestBluetoothPermission(['scan', 'connect']))) throw new Error();
        removeListener = b.addScanResultsListener((devices) => {
          const found = devices.map((d) => shareTokenFromServices(d.serviceUUIDs));
          setTokens((prev) => {
            const next = [...new Set([...prev, ...found.filter((t): t is string => !!t)])];
            return next.length === prev.length ? prev : next;
          });
        });
        b.startScan({ serviceUUIDs: [NEARBY_SERVICE_UUID] });
      } catch {
        setError(OFF_TEXT);
      }
    })();
    return () => {
      removeListener?.();
      b?.stopScan();
    };
  }, []);

  return { tokens, error };
}

function FoundCourse({ token }: { token: string }) {
  const preview = useQuery({
    queryKey: ['share', token],
    queryFn: () => apiFetch<SharePreview>(`/api/v1/share/${token}`),
  });
  // Link đã tắt hoặc lỗi: không hiện, máy phát cũ vẫn có thể còn sóng.
  if (!preview.data) return null;
  return (
    <Card style={{ gap: space.sm }}>
      <Txt variant="bodyStrong">{preview.data.title}</Txt>
      <Txt variant="small" tone="subtle">
        {`${preview.data.ownerName} · ${preview.data.lessonCount} bài`}
      </Txt>
      <Button
        label="Nhận khoá học"
        onPress={() => router.push(`/share/${token}` as Href)}
        style={{ alignSelf: 'flex-start' }}
      />
    </Card>
  );
}

/** Nội dung màn "Nhận chia sẻ": dò liên tục khi màn đang mở. */
export function NearbyReceive() {
  const { tokens, error } = useNearbyTokens();
  return (
    <View style={{ gap: space.md }}>
      <Txt variant="small" tone="subtle">
        Đặt hai máy gần nhau. Máy chủ khoá học bấm “Chia sẻ gần” trong trang khoá học.
      </Txt>
      {error ? (
        <InlineError>{error}</InlineError>
      ) : (
        tokens.length === 0 && <Txt variant="body">Đang tìm khoá học ở gần…</Txt>
      )}
      {tokens.map((t) => (
        <FoundCourse key={t} token={t} />
      ))}
    </View>
  );
}
