import { useEffect, useState } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import {
  useSafeAreaInsets as useNativeInsets,
  type EdgeInsets,
} from 'react-native-safe-area-context';
import * as ScreenOrientation from 'expo-screen-orientation';
import { isRTL } from '@/i18n/direction';

const swap = (i: EdgeInsets): EdgeInsets => ({ ...i, left: i.right, right: i.left });

/**
 * Lề an toàn dùng với `paddingLeft`/`paddingRight`. Giao diện phải sang trái thì hệ thống đổi chỗ hai
 * lề đó, nên số đo của máy (tai thỏ khi xoay ngang) phải đổi chỗ theo.
 */
export function useSafeAreaInsets(): EdgeInsets {
  const insets = useNativeInsets();
  return isRTL ? swap(insets) : insets;
}

/** iPhone xoay ngang báo lề hai bên bằng nhau dù tai thỏ chỉ ở một bên: bỏ lề bên không có tai thỏ. */
export function dropFlatSide(insets: EdgeInsets, notch: 'left' | 'right' | null): EdgeInsets {
  if (notch === null || insets.left !== insets.right) return insets;
  return notch === 'left' ? { ...insets, right: 0 } : { ...insets, left: 0 };
}

/** Phía có tai thỏ của iPhone xoay ngang. Android đã báo lề đúng một bên nên không cần. */
function useNotchSide(): 'left' | 'right' | null {
  const { width, height } = useWindowDimensions();
  const [side, setSide] = useState<'left' | 'right' | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    let alive = true;
    const read = (o: ScreenOrientation.Orientation) => {
      if (!alive) return;
      // Tên theo phía nút home cũ: "right" là đỉnh máy, tức tai thỏ, nằm bên trái.
      if (o === ScreenOrientation.Orientation.LANDSCAPE_RIGHT) setSide('left');
      else if (o === ScreenOrientation.Orientation.LANDSCAPE_LEFT) setSide('right');
      else setSide(null);
    };
    ScreenOrientation.getOrientationAsync().then(read, () => undefined);
    const sub = ScreenOrientation.addOrientationChangeListener((e) =>
      read(e.orientationInfo.orientation),
    );
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return width > height ? side : null;
}

/**
 * Lề cho khung có rail ở đầu dòng: `rail` sát mép khi bên đó không có tai thỏ, `scene` là lề còn lại
 * cho nội dung (theo chiều của máy, đưa vào `SafeAreaInsetsContext`), vì rail đã chiếm mép đầu dòng.
 */
export function useRailInsets(): { rail: EdgeInsets; scene: EdgeInsets } {
  const native = dropFlatSide(useNativeInsets(), useNotchSide());
  return {
    rail: isRTL ? swap(native) : native,
    scene: isRTL ? { ...native, right: 0 } : { ...native, left: 0 },
  };
}
