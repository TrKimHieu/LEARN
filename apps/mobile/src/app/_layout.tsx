import { useEffect, useRef, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { router, Stack, usePathname, type ErrorBoundaryProps, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Txt } from '@/components/ui';
import { LogoMark, Mascot } from '@/components/mascot';
import { AuthProvider, useAuth } from '@/features/auth/auth-context';
import { releaseLink, safePushPath } from '@/lib/deep-link';
import { registerPushToken } from '@/features/notifications/push-registration';
import * as Notifications from 'expo-notifications';
import { reportError, startMonitoring } from '@/lib/monitoring';
import { queryClient } from '@/lib/query-client';
import { OfflinePill } from '@/components/offline-pill';
import { ServerConnectionScreen, TestingBanner } from '@/components/server-connection-screen';
import { testingAvailable } from '@/lib/testing-mode';
import { OfflineProvider } from '@/features/offline/offline-provider';
import { startNetworkSync } from '@/lib/offline/network';
import { FONT_SOURCES } from '@/theme/fonts';
import { ThemeProvider, usePalette } from '@/theme/theme';
import { dark, font, light, space } from '@/theme/tokens';

// Trước mọi màn, để bắt được cả lỗi lúc khởi động.
startMonitoring();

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
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <OfflineProvider>
              {/* Android edge-to-edge bỏ qua `adjustResize`, bàn phím che ô nhập ở mọi màn: co cả app
                  tại đây. iOS do từng màn tự lo. */}
              <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'android' ? 'padding' : undefined}
              >
                <TestingBanner />
                <RootNavigator />
                <ServerConnectionScreen />
              </KeyboardAvoidingView>
              <OfflineBadge />
            </OfflineProvider>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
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
        Đã có lỗi xảy ra
      </Text>
      <Text style={{ fontSize: 15, lineHeight: 22, color: p.fgSubtle, textAlign: 'center' }}>
        Ứng dụng gặp lỗi không lường trước. Thử lại, nếu vẫn lỗi hãy đóng hẳn ứng dụng rồi mở lại.
      </Text>
      {eventId && (
        <Text style={{ fontSize: 13, color: p.fgSubtle }}>Mã lỗi: {eventId.slice(0, 8)}</Text>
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
        <Text style={{ color: p.primaryFg, fontSize: 16, fontWeight: '600' }}>Thử lại</Text>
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
/** Viên "Offline" nổi ở góc trên, không chặn chạm vào nội dung bên dưới. */
function OfflineBadge() {
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', top: insets.top + space.xs, right: insets.right + space.lg }}
    >
      <OfflinePill />
    </View>
  );
}

function RootNavigator() {
  const { status, retry, user, enterTesting, testing, pendingEmail } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const p = usePalette();
  const signedIn = status === 'authed';
  // Email chưa xác minh: chỉ vào được màn nhập mã. Chế độ Testing dùng dữ liệu giả, bỏ qua.
  // `pendingEmail`: vừa đăng ký (hoặc đăng nhập tài khoản chưa xác minh) — chưa có phiên.
  const needsVerify =
    (signedIn && !testing && !user?.emailVerifiedAt) || (!signedIn && pendingEmail != null);
  const authed = signedIn && !needsVerify;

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
    const sub = Notifications.addNotificationResponseReceivedListener((res) => {
      const url = safePushPath(res.notification.request.content.data?.url);
      if (url) router.navigate(url as Href);
    });
    return () => sub.remove();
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
          Không kết nối được máy chủ
        </Txt>
        <Txt variant="small" tone="subtle" style={{ textAlign: 'center' }}>
          Phiên đăng nhập vẫn được giữ trên máy. Kiểm tra kết nối Internet rồi thử lại.
        </Txt>
        <Button label="Thử lại" icon="retry" onPress={retry} />
        {testingAvailable() && (
          <Button label="Testing" variant="secondary" onPress={() => void enterTesting()} />
        )}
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
          headerTitleStyle: { fontFamily: font.semibold, fontSize: 17, color: p.fg },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: p.app },
        }}
      >
        <Stack.Protected guard={authed}>
          {/* `title` không hiện (header ẩn) nhưng là nhãn nút quay lại của màn con; thiếu thì trình đọc màn hình đọc "(tabs)". */}
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Trang chính' }} />
          <Stack.Screen name="review" options={{ title: 'Ôn tập' }} />
          <Stack.Screen name="mistakes" options={{ title: 'Luyện lỗi sai' }} />
          <Stack.Screen name="storage" options={{ title: 'Quản lý dung lượng' }} />

          <Stack.Screen name="settings" options={{ title: 'Cài đặt' }} />
          <Stack.Screen name="settings-password" options={{ title: 'Đổi mật khẩu' }} />
          <Stack.Screen name="delete-account" options={{ title: 'Xoá tài khoản' }} />
          <Stack.Screen
            name="report"
            options={{ presentation: 'modal', title: 'Báo cáo vi phạm' }}
          />
          <Stack.Screen
            name="source-viewer"
            options={{ presentation: 'modal', title: 'Tài liệu gốc' }}
          />
          <Stack.Screen name="notifications" options={{ title: 'Thông báo' }} />
          <Stack.Screen name="share/nearby" options={{ title: 'Nhận chia sẻ' }} />
          <Stack.Screen name="share/[token]" options={{ title: 'Khoá học được chia sẻ' }} />
          <Stack.Screen name="deck/[deckId]" options={{ title: 'Bộ thẻ' }} />
          <Stack.Screen name="deck-review" options={{ title: 'Ôn thẻ' }} />
          <Stack.Screen name="flashcards-generate" options={{ title: 'Sinh thẻ bằng AI' }} />
          <Stack.Screen name="flashcards-drafts" options={{ title: 'Duyệt thẻ' }} />
          <Stack.Screen name="credits/index" options={{ title: 'Credit' }} />
          <Stack.Screen name="credits/[orderId]" options={{ title: 'Nạp credit' }} />
          <Stack.Screen name="saved" options={{ title: 'Đã lưu' }} />
          <Stack.Screen name="welcome" options={{ presentation: 'modal', title: 'Bắt đầu' }} />
          <Stack.Screen name="course/[courseId]/concepts" options={{ title: 'Thuật ngữ' }} />
          <Stack.Screen name="history" options={{ title: 'Lịch sử làm bài' }} />
          <Stack.Screen name="account" options={{ title: 'Tài khoản và bảo mật' }} />
          <Stack.Screen name="appearance" options={{ title: 'Giao diện' }} />
          <Stack.Screen name="legal" options={{ title: 'Điều khoản' }} />
          <Stack.Screen name="course/new" options={{ presentation: 'modal', title: 'Tài liệu' }} />
          <Stack.Screen name="course/[courseId]/index" options={{ title: 'Quản lý khoá' }} />
          <Stack.Screen
            name="course/[courseId]/lesson/[lessonId]/index"
            options={{ title: 'Bài học' }}
          />
          <Stack.Screen
            name="course/[courseId]/lesson/[lessonId]/practice"
            options={{ title: 'Bài tập' }}
          />
          <Stack.Screen
            name="course/[courseId]/lesson/[lessonId]/edit"
            options={{ presentation: 'modal', title: 'Sửa bài học' }}
          />
        </Stack.Protected>
        {/* Quản trị rút gọn: lớp UX — server chặn thật bằng RolesGuard. */}
        <Stack.Protected guard={authed && isAdmin}>
          <Stack.Screen name="admin/index" options={{ title: 'Quản trị' }} />
          <Stack.Screen name="admin/ai-jobs/index" options={{ title: 'AI Job' }} />
          <Stack.Screen name="admin/directory" options={{ title: 'Quản trị' }} />
          <Stack.Screen name="admin/reports" options={{ title: 'Báo cáo vi phạm' }} />
          <Stack.Screen name="admin/ai-jobs/[jobId]" options={{ title: 'AI Job' }} />
        </Stack.Protected>
        <Stack.Protected guard={needsVerify}>
          <Stack.Screen name="verify-email" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn && !needsVerify}>
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg },
});
