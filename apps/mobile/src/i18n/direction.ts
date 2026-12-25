import { reloadAppAsync } from 'expo';
import { I18nManager, Platform } from 'react-native';
import { language } from './index';
import type { Direction } from './languages';
import { readDirection } from './storage';

/** Hướng đang hiện thật trên màn; hệ điều hành chỉ đổi khi app khởi động lại. */
export const isRTL: boolean =
  Platform.OS === 'web'
    ? typeof document !== 'undefined' && readDirection(language) === 'rtl'
    : I18nManager.getConstants().isRTL;

/** 1 hoặc -1: nhân vào khoảng dịch ngang và cử chỉ vuốt, là những thứ hệ thống không tự lật. */
export const directionSign = isRTL ? -1 : 1;

/**
 * Ghi hướng cho lần khởi động tới. Cấm luôn hướng ngược lại: máy đặt tiếng Ả Rập sẽ tự lật app đang
 * hiện tiếng Việt nếu chỉ dựa vào `forceRTL`.
 */
export function setNativeDirection(direction: Direction): void {
  if (Platform.OS === 'web') {
    if (typeof document !== 'undefined') document.documentElement.dir = direction;
    return;
  }
  I18nManager.allowRTL(direction === 'rtl');
  I18nManager.forceRTL(direction === 'rtl');
}

export async function restartApp(): Promise<void> {
  if (Platform.OS === 'web') globalThis.location?.reload();
  else await reloadAppAsync('Đổi ngôn ngữ');
}

setNativeDirection(readDirection(language));
