import { useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { useSafeAreaInsets } from '@/lib/insets';
import { usePalette } from '@/theme/theme';

/** Thanh điều hướng cao nhất là 48; lề dưới lớn hơn mức này là đang gồm cả bàn phím. */
const MAX_NAV_BAR = 100;

/** Bàn phím đang mở. */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () =>
      setOpen(true),
    );
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () =>
      setOpen(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

/**
 * Co cả app lên trên bàn phím, một chỗ cho mọi màn (Android edge-to-edge bỏ qua `adjustResize`, iOS
 * không tự co). Bàn phím đang mở thì lề dưới là 0: thanh điều hướng đã nằm sau bàn phím, và trên
 * Android `insets.bottom` lúc đó gồm cả bàn phím nên thanh dưới phình ra che hết nội dung.
 */
export function KeyboardFrame({ children }: { children: React.ReactNode }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const open = useKeyboardOpen();
  // Lề và sự kiện bàn phím đổi lệch nhịp nhau: không chặn thì thanh nút vọt lên giữa màn một thoáng.
  const covered = open || insets.bottom > MAX_NAV_BAR;
  return (
    <KeyboardAvoidingView
      // Bàn phím đóng trước khi khung giãn lại: phần hở phải cùng màu nền, không chớp trắng.
      style={{ flex: 1, backgroundColor: p.app }}
      behavior={Platform.OS === 'web' ? undefined : 'padding'}
    >
      <SafeAreaInsetsContext.Provider value={covered ? { ...insets, bottom: 0 } : insets}>
        {children}
      </SafeAreaInsetsContext.Provider>
    </KeyboardAvoidingView>
  );
}

/** Màn `presentation: 'modal'` trên iOS có khung riêng, không co theo gốc: tự né bàn phím. */
export function ModalKeyboardFrame({ children }: { children: React.ReactNode }) {
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {children}
    </KeyboardAvoidingView>
  );
}
