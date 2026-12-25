import {
  useSafeAreaInsets as useNativeInsets,
  type EdgeInsets,
} from 'react-native-safe-area-context';
import { isRTL } from '@/i18n/direction';

/**
 * Lề an toàn dùng với `paddingLeft`/`paddingRight`. Giao diện phải sang trái thì hệ thống đổi chỗ hai
 * lề đó, nên số đo của máy (tai thỏ khi xoay ngang) phải đổi chỗ theo.
 */
export function useSafeAreaInsets(): EdgeInsets {
  const insets = useNativeInsets();
  return isRTL ? { ...insets, left: insets.right, right: insets.left } : insets;
}
