import { useEffect, useRef, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { router, Stack, usePathname, type ErrorBoundaryProps, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Txt } from '@/components/ui';
import { LogoMark, Mascot } from '@/components/mascot';
import { AuthProvider, useAuth } from '@/features/auth/auth-context';
import { releaseLink, safePushPath } from '@/lib/deep-link';
import { registerPushToken } from '@/features/notifications/push-registration';
import { onNotificationTap, showWhileOpen } from '@/lib/notifications';
import { reportError, startMonitoring } from '@/lib/monitoring';
import { queryClient } from '@/lib/query-client';
import { KeyboardFrame } from '@/components/keyboard-frame';
import { OfflineFrame } from '@/components/offline-frame';
import { ServerConnectionScreen } from '@/components/server-connection-screen';
import { OfflineProvider } from '@/features/offline/offline-provider';
import { startNetworkSync } from '@/lib/offline/network';
import { FONT_SOURCES } from '@/theme/fonts';
import { ThemeProvider, usePalette } from '@/theme/theme';
import { dark, font, light, space } from '@/theme/tokens';
import { tr } from '@/i18n';
import '@/i18n/direction';

// Trước mọi màn, để bắt được cả lỗi lúc khởi động.
startMonitoring();
showWhileOpen();

// Mở thẳng từ link vẫn có tab bên dưới để quay lại (F4-1).
export const unstable_settings = { anchor: '(tabs)' };

/** Các tab: đứng một mình là đúng, không cần đặt trang chính bên dưới. */
const TAB_PATHS = new Set(['/courses', '/decks', '/', '/me', '/practice', '/progress']);

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(FONT_SOURCES);
  // Trạng thái mạng thật vào onlineManager của React Query (R2) — một lần cho cả app.
  useEffect(() => startNetworkSync(), []);
  // Lỗi nạp font thì vẫn chạy bằng font hệ thống, không kẹt ở màn trắng.
  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <AuthProvider>
              <OfflineProvider>
                <OfflineFrame>
                  <KeyboardFrame>
                    <RootNavigator />
                    <ServerConnectionScreen />
                  </KeyboardFrame>
                </OfflineFrame>
              </OfflineProvider>
            </AuthProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Lỗi render không bắt được ở màn nào — như `apps/web/src/app/error.tsx`. Chạy THAY cho layout gốc
 * nên không có ThemeProvider/QueryClient: tự chọn bảng màu theo hệ thống, chỉ dùng component RN
 * thuần. Không hiện stack trace cho người dùng.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const [eventId, setEventId] = useState<string | null>(null);
  useEffect(() => setEventId(reportError(error, 'render')), [error]);
  const scheme = useColorScheme();
  const p = scheme === 'dark' ? dark : light;
  return (
    <View style={[styles.center, { backgroundColor: p.app, padding: space.xl }]}>
      <Text style={{ fontSize: 22, fontWeight: '700', color: p.fg, textAlign: 'center' }}>
        {tr('Đã có lỗi xảy ra')}
      </Text>
      <Text style={{ fontSize: 15, lineHeight: 22, color: p.fgSubtle, textAlign: 'center' }}>
        {tr(
          'Ứng dụng gặp lỗi không lường trước. Thử lại, nếu vẫn lỗi hãy đóng hẳn ứng dụng rồi mở lại.',
        )}
      </Text>
      {eventId && (
        <Text style={{ fontSize: 13, color: p.fgSubtle }}>
          {tr('Mã lỗi: {0}', eventId.slice(0, 8))}
        </Text>
      )}
      <Pressable
        onPress={() => void retry()}
        accessibilityRole="button"
        style={{
          backgroundColor: p.primary,
          borderRadius: 8,
          paddingHorizontal: space.xl,
          paddingVertical: space.md,
        }}
      >
        <Text style={{ color: p.primaryFg, fontSize: 16, fontWeight: '600' }}>{tr('Thử lại')}</Text>
      </Pressable>
    </View>
  );
}

/**
 * Root Stack — bài giảng Navigation §4.3.4 / §4.7 (DocsTest):
 * - `(auth)` và phần còn lại bảo vệ bằng `Stack.Protected`: chưa đăng nhập thì các route trong app
 *   không tồn tại, deep link vào đó tự rơi về đăng nhập; đăng nhập xong tự chuyển vào app.
 * - `(tabs)`: 4 đích cấp cao ngang hàng (như thanh điều hướng web).
 * - Chi tiết khoá học / đọc bài / bài tập nằm ở Root Stack, ngoài Tabs → che tab bar khi đi sâu.
 * - Tạo khoá học, sửa bài học: `modal` — tác vụ tạm thời cần tập trung.
 */
function RootNavigator() {
  const { status, retry, user, pendingEmail } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const p = usePalette();
  const signedIn = status === 'authed';
  // Email chưa xác minh: chỉ vào được màn nhập mã.
  // `pendingEmail`: vừa đăng ký (hoặc đăng nhập tài khoản chưa xác minh) — chưa có phiên.
  const needsVerify = (signedIn && !user?.emailVerifiedAt) || (!signedIn && pendingEmail != null);
  const authed = signedIn && !needsVerify;
  // Guard đóng thì về đúng cửa vào của trạng thái hiện tại; thiếu `redirectTo`, router chọn màn đầu
  // tiên còn mở, là "Ngôn ngữ".
  const entry = needsVerify ? 'verify-email' : signedIn ? '(tabs)' : '(auth)';

  const path = usePathname();
  const pathRef = useRef(path);
  useEffect(() => {
    pathRef.current = path;
  }, [path]);

  // Link mở lúc chưa vào được app (F4-1): đi tới đó ngay khi vào được.
  useEffect(() => {
    const target = releaseLink(authed);
    if (!authed) return;
    // Chờ một nhịp: `Stack` còn đang đổi bộ màn theo guard, đi ngay thì lệnh bị bỏ.
    const t = setTimeout(() => {
      const here = pathRef.current;
      // App đang tắt mà mở bằng link: `anchor` bị bỏ qua vì lúc đó chưa đăng nhập xong, màn đích
      // đứng một mình, không có đường về. Đặt trang chính xuống dưới rồi mở lại màn đích.
      if (!router.canGoBack() && !TAB_PATHS.has(here)) {
        router.replace('/');
        router.push((target ?? here) as Href);
      } else if (target) router.navigate(target as Href);
    }, 0);
    return () => clearTimeout(t);
  }, [authed]);

  // Push chia sẻ khoá học: đăng ký khi vào được app; bấm push thì mở đúng màn (`data.url`).
  useEffect(() => {
    if (!authed) return;
    void registerPushToken();
    return onNotificationTap((target) => {
      const url = safePushPath(target);
      if (url) router.navigate(url as Href);
    });
  }, [authed]);

  if (status === 'loading') {
    return (
      <View style={[styles.center, { backgroundColor: p.app }]}>
        <StatusBar style={p.scheme === 'dark' ? 'light' : 'dark'} />
        <LogoMark size={56} />
        <ActivityIndicator color={p.fgSubtle} />
      </View>
    );
  }

  if (status === 'offline') {
    return (
      <View style={[styles.center, { backgroundColor: p.app, padding: space.xl }]}>
        <StatusBar style={p.scheme === 'dark' ? 'light' : 'dark'} />
        <Mascot state="alerting" size={88} />
        <Txt variant="heading" style={{ textAlign: 'center' }}>
          {tr('Không kết nối được máy chủ')}
        </Txt>
        <Txt variant="small" tone="subtle" style={{ textAlign: 'center' }}>
          {tr('Phiên đăng nhập vẫn được giữ trên máy. Kiểm tra kết nối Internet rồi thử lại.')}
        </Txt>
        <Button label={tr('Thử lại')} icon="retry" onPress={retry} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={p.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: p.app },
          headerTintColor: p.fg,
          headerTitleStyle: { ...font.semibold, fontSize: 17, color: p.fg },
          // iOS luôn canh giữa, Android mặc định canh trái: cho hai máy giống nhau.
          headerTitleAlign: 'center',
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: p.app },
        }}
      >
        <Stack.Protected guard={authed} redirectTo={entry}>
          {/* `title` không hiện (header ẩn) nhưng là nhãn nút quay lại của màn con; thiếu thì trình đọc màn hình đọc "(tabs)". */}
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: tr('Trang chính') }} />
          {/* Hai màn ôn chấm bằng vuốt ngang: tắt vuốt để quay lại, kẻo vuốt "Thuộc" là rời màn. */}
          <Stack.Screen name="review" options={{ title: tr('Ôn tập'), gestureEnabled: false }} />
          <Stack.Screen name="mistakes" options={{ title: tr('Luyện lỗi sai') }} />
          <Stack.Screen name="storage" options={{ title: tr('Quản lý dung lượng') }} />

          <Stack.Screen name="settings" options={{ title: tr('Cài đặt') }} />
          <Stack.Screen name="settings-password" options={{ title: tr('Đổi mật khẩu') }} />
          <Stack.Screen name="delete-account" options={{ title: tr('Xoá tài khoản') }} />
          <Stack.Screen
            name="report"
            options={{ presentation: 'modal', title: tr('Báo cáo vi phạm') }}
          />
          <Stack.Screen
            name="source-viewer"
            options={{ presentation: 'modal', title: tr('Tài liệu gốc') }}
          />
          <Stack.Screen name="notifications" options={{ title: tr('Thông báo') }} />
          <Stack.Screen name="share/nearby" options={{ title: tr('Nhận chia sẻ') }} />
          <Stack.Screen name="share/[token]" options={{ title: tr('Khoá học được chia sẻ') }} />
          <Stack.Screen name="deck/[deckId]" options={{ title: tr('Bộ thẻ') }} />
          <Stack.Screen
            name="deck-review"
            options={{ title: tr('Ôn thẻ'), gestureEnabled: false }}
          />
          <Stack.Screen name="flashcards-generate" options={{ title: tr('Tạo thẻ bằng AI') }} />
          <Stack.Screen name="flashcards-drafts" options={{ title: tr('Duyệt thẻ') }} />
          <Stack.Screen name="credits/index" options={{ title: tr('Credit') }} />
          <Stack.Screen name="credits/[orderId]" options={{ title: tr('Nạp credit') }} />
          <Stack.Screen name="saved" options={{ title: tr('Đã lưu') }} />
          <Stack.Screen name="welcome" options={{ presentation: 'modal', title: tr('Bắt đầu') }} />
          <Stack.Screen name="course/[courseId]/concepts" options={{ title: tr('Thuật ngữ') }} />
          <Stack.Screen name="history" options={{ title: tr('Lịch sử làm bài') }} />
          <Stack.Screen name="account" options={{ title: tr('Tài khoản và bảo mật') }} />
          <Stack.Screen name="blocked" options={{ title: tr('Người đã chặn') }} />
          <Stack.Screen
            name="course/new"
            options={{ presentation: 'modal', title: tr('Tài liệu') }}
          />
          <Stack.Screen name="course/[courseId]/index" options={{ title: tr('Quản lý khoá') }} />
          <Stack.Screen
            name="course/[courseId]/lesson/[lessonId]/index"
            options={{ title: tr('Bài học') }}
          />
          <Stack.Screen
            name="course/[courseId]/lesson/[lessonId]/practice"
            options={{ title: tr('Bài tập') }}
          />
          <Stack.Screen
            name="course/[courseId]/lesson/[lessonId]/edit"
            options={{ presentation: 'modal', title: tr('Sửa bài học') }}
          />
        </Stack.Protected>
        {/* Quản trị rút gọn: lớp UX — server chặn thật bằng RolesGuard. */}
        {/* Ngoài mọi guard: người chưa đọc được tiếng Việt phải đổi được ngôn ngữ trước khi đăng nhập. */}
        <Stack.Screen name="language" options={{ title: tr('Ngôn ngữ') }} />
        <Stack.Protected guard={authed && isAdmin} redirectTo={entry}>
          <Stack.Screen name="admin/index" options={{ title: tr('Quản trị') }} />
          <Stack.Screen name="admin/ai-jobs/index" options={{ title: tr('AI Job') }} />
          <Stack.Screen name="admin/directory" options={{ title: tr('Danh bạ và nạp credit') }} />
          <Stack.Screen name="admin/reports" options={{ title: tr('Báo cáo vi phạm') }} />
          <Stack.Screen name="admin/ai-jobs/[jobId]" options={{ title: tr('AI Job') }} />
        </Stack.Protected>
        <Stack.Protected guard={needsVerify} redirectTo={entry}>
          <Stack.Screen name="verify-email" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn && !needsVerify} redirectTo={entry}>
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg },
});
