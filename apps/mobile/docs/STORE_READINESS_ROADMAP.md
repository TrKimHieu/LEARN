# LEARN Mobile — Store Readiness Roadmap

Ngày audit: 2026-12-14. Phạm vi: `apps/mobile` (+ phần backend/web liên quan tới yêu cầu Store). Chỉ đọc code, chưa chạy build/thiết bị.

## 1. Codebase Audit

### 1.1 Tech stack

| Hạng mục | Hiện trạng | Nguồn |
| --- | --- | --- |
| Framework | Expo SDK ~58, React Native 0.88.1, React 19.3 | `package.json` |
| Điều hướng | `expo-router` ~58 (typed routes), entry `expo-router/entry` | `package.json`, `app.json` |
| State / data | `@tanstack/react-query` + `react-query-persist-client`; SQLite per-account (`expo-sqlite`) cache + outbox | `src/lib/query-client.ts`, `src/lib/db`, `src/lib/offline` |
| Auth token | Refresh token trong `expo-secure-store`, access token trong bộ nhớ | `src/lib/token-store.ts` |
| UI | Component nội bộ `src/components/ui`, `phosphor-react-native`, `react-native-svg`, font Inter + Plus Jakarta Sans | `src/components`, `src/theme` |
| Contracts | `@learn/contracts` (workspace) + `zod` | `src/contracts` |
| Native features | `expo-notifications`, `expo-document-picker`, `expo-file-system`, `@react-native-ml-kit/text-recognition` (OCR), `pdfjs-dist` (trong WebView), `expo-updates` (OTA, runtime `fingerprint`) | `package.json`, `src/features/import` |
| Backend | NestJS API (`apps/api`), Prisma, Redis; web Next.js (`apps/web`) phục vụ `/privacy` và `assetlinks.json` | `apps/api/src`, `apps/web/src/app` |
| Build / CI | EAS (`eas.json`: development / preview(apk) / production), GH Actions `mobile-ci.yml` (lint, typecheck, test, export), `mobile-apk.yml` (EAS preview APK) | `eas.json`, `.github/workflows` |

### 1.2 Feature completeness

| Luồng / màn hình | File | Trạng thái | Ghi chú |
| --- | --- | --- | --- |
| Đăng nhập / đăng ký | `src/app/(auth)/login.tsx`, `register.tsx` | [DONE] | API thật |
| Quên / đặt lại mật khẩu | `(auth)/forgot-password.tsx`, `reset-password.tsx` | [DONE] | Cần nghiệm thu mail thật trên staging |
| Xác minh email | `src/app/verify-email.tsx` | [DONE] | |
| Đổi mật khẩu | `src/app/settings-password.tsx` | [DONE] | |
| Xoá tài khoản | `src/app/delete-account.tsx`, `apps/api/src/domains/auth/application/auth.service.ts` | [DONE] | Backend soft delete: ẩn email/tên, xoá hash mật khẩu, thu hồi refresh token, ghi audit. Đồng thời ẩn khoá học/bộ thẻ, thu hồi link chia sẻ, gỡ thành viên (báo `COURSE_DELETED`), xoá push token/thông báo (2026-12-14) |
| Chỉnh sửa profile | `src/features/auth/components/profile-card.tsx` | [DONE] | Sửa tên hiển thị qua `PATCH /api/v1/auth/me` (2026-12-14) |
| Home / tổng quan | `(tabs)/index.tsx` | [DONE] | SRS đã có API thật (`/api/v1/reviews`, `/api/v1/cards`); không thấy dữ liệu giả |
| Khoá học CRUD, chi tiết, bài học, sửa bài | `(tabs)/courses.tsx`, `course/**` | [DONE] | |
| Luyện tập / chấm điểm | `course/[courseId]/lesson/[lessonId]/practice.tsx` | [DONE] | Offline submit qua outbox + `Idempotency-Key` |
| Flashcards, deck, review, drafts, generate AI | `(tabs)/decks.tsx`, `deck/[deckId].tsx`, `deck-review.tsx`, `review.tsx`, `flashcards-*.tsx` | [DONE] | Cần nghiệm thu staging |
| Tạo từ tài liệu (import/OCR/PDF) | `(tabs)/create.tsx`, `src/features/import` | [MOCK/PARTIAL] | Gate PDF 100 trang/25 MiB chưa xác nhận trên máy thật |
| Tiến trình | `(tabs)/progress.tsx` | [DONE] | Backend có `gamification` (XP); không thấy dữ liệu giả. Chưa nghiệm thu thiết bị |
| Focus (pomodoro) | `src/app/focus.tsx` | [DONE] | |
| Bạn bè / leaderboard | `src/app/friends.tsx`, `src/features/friends`, `src/features/moderation` | [DONE] | Báo cáo, chặn/bỏ chặn (2026-12-14) |
| Chia sẻ link | `src/app/share/[token].tsx`, `+native-intent.ts` | [MOCK/PARTIAL] | Android App Links có; iOS Universal Links chưa |
| Thông báo | `src/app/notifications.tsx`, `src/features/notifications/push-registration.ts` | [MOCK/PARTIAL] | Chưa cấu hình APNs/FCM credentials |
| Bảng giá | `src/app/pricing.tsx` | [MOCK/PARTIAL] | Chỉ xem, không mua trong app; backend Stripe trả 501 khi không có key |
| Quản lý dung lượng | `src/app/storage.tsx` | [DONE] | |
| Admin | `src/app/admin/**` | [DONE] | Ẩn theo role, server chặn bằng RolesGuard |
| Offline / mất server | `src/components/offline-pill.tsx`, `server-connection-screen.tsx` | [DONE] | Có "Testing" mode dữ liệu mẫu |
| Điều khoản sử dụng (ToS) | `apps/web/src/app/terms/page.tsx`, `src/app/settings.tsx`, `(auth)/register.tsx` | [DONE] | Bản nháp, cần duyệt nội dung pháp lý (2026-12-14) |
| Consent / analytics | — | N/A | Không thấy SDK tracking |

### 1.3 Tech debt & chất lượng

| Vấn đề | Vị trí | Mức |
| --- | --- | --- |
| Cả 3 profile đã trỏ `https://learnwebsite.id.vn` (health 200, 2026-12-14) | `eas.json` | P2 |
| `@expo/ngrok` nằm trong `dependencies` (công cụ dev) | `package.json` | P1 |
| Testing mode tắt ở production (`testingAvailable()`); mã mock vẫn nằm trong bundle | `src/lib/testing-mode.ts`, `src/lib/testing/` | P2 |
| Settings hiển thị URL máy chủ cho người dùng cuối | `src/app/settings.tsx` | P2 |
| `submit.production` rỗng; chưa có ASC App ID / Play service account | `eas.json` | P0 |
| CI chỉ build APK preview, chưa có job AAB/IPA production | `.github/workflows/mobile-apk.yml` | P1 |
| Không có crash reporting (Sentry/Crashlytics) | — | P1 |
| `console.*`/TODO/FIXME: không còn trong `src` (trừ file sinh `pdfjs-source.generated.ts`) | — | OK |
| Nghiệm thu thiết bị thật (xoay, chữ lớn, dark mode, offline) còn mở | `docs/archive/mobile/mobile-roadmap-status.md` | P0 |

## 2. Store Compliance Gap Analysis

### 2.1 Pháp lý & quyền riêng tư

| Yêu cầu | Trạng thái | Gap |
| --- | --- | --- |
| Xoá tài khoản trong app (Apple 5.1.1(v), Google Play) | Có | Google Play cần thêm **URL web xoá tài khoản** khai trong Data safety |
| Privacy Policy | Có link `${apiUrl}/privacy` → `apps/web/src/app/privacy` | Cần URL production cố định, link cả ở màn đăng ký |
| Terms of Service | Thiếu | Tạo trang + link ở đăng ký và Settings |
| Purpose strings iOS | Không khai báo `infoPlist` | App chỉ dùng DocumentPicker (không cần quyền) + notifications; nếu có ảnh/camera cho OCR phải thêm `NSPhotoLibraryUsageDescription`/`NSCameraUsageDescription` |
| Android permissions | Mặc định Expo | Rà `POST_NOTIFICATIONS`, loại quyền thừa bằng `android.blockedPermissions` |
| Export compliance | `usesNonExemptEncryption: false` | OK |
| Privacy Manifest (iOS) / Data safety (Play) | Chưa có | Khai `privacyManifests` trong `app.json` (AsyncStorage/UserDefaults API reasons), điền Data safety form |
| UGC (bạn bè, chia sẻ khoá học/deck) — Apple 1.2 | Có báo cáo, chặn, admin gỡ/khoá, EULA trong `/terms` | Quy trình trực xử lý báo cáo ≤24h (con người) |
| Thanh toán số (Apple 3.1.1, Play Billing) | Chỉ xem gói, không mua | Giữ "không mua, không link ra ngoài" hoặc tích hợp IAP. Không được dẫn tới Stripe từ app |

### 2.2 Tài nguyên & cấu hình release

| Hạng mục | Trạng thái | Gap |
| --- | --- | --- |
| App icon | `assets/icon.png` 1024×1024 RGB (không alpha), adaptive icon đủ 3 lớp | OK: sinh từ logo riêng `assets/logo/learn-mark.svg` bởi `scripts/gen-icons.mjs` |
| Splash screen | Có `assets/splash-icon.png` nhưng chưa khai plugin `expo-splash-screen` | Thêm config splash (sáng/tối) |
| Bundle ID / package | `com.learnapp.mobile` | Xác nhận sở hữu tên, đăng ký trên ASC/Play Console |
| Version | `version 1.0.0`, `versionCode 1`, `appVersionSource: local`, `autoIncrement` | Cân nhắc `appVersionSource: remote` để tránh trùng build number |
| Deep link | scheme `learn`, Android App Links (`app.config.js`) | iOS thiếu `associatedDomains` + `apple-app-site-association` |
| Push | `expo-notifications` dùng nhưng chưa khai plugin | Thêm plugin, upload APNs key + FCM v1 credentials lên EAS |
| Production build | Hermes mặc định RN 0.88, `expo-dev-client` chỉ ảnh hưởng profile development | Bật R8/shrink (`expo-build-properties`) nếu cần giảm size |
| OTA | `expo-updates`, channel theo profile | OK; tránh OTA thay đổi hành vi đã review |

### 2.3 Minimum functionality

| Hạng mục | Trạng thái | Gap |
| --- | --- | --- |
| Mất mạng / lỗi server | Có `OfflinePill`, `ServerConnectionScreen`, cache SQLite 7 ngày, outbox | Nghiệm thu máy thật (checklist R2) |
| Tài khoản demo cho reviewer | Chưa có trên production | Tạo tài khoản seed trên backend production, điền App Review Information / Play App access |
| Nút "Testing" dữ liệu mẫu khi mất server | Có | Reviewer có thể coi là app placeholder/demo (Apple 2.1, 4.2). Ẩn trong build production hoặc đổi thành chế độ demo rõ ràng |
| Admin UI | Ẩn theo role | OK |

## 3. Store-Ready Roadmap

### Milestone 1 — Core Completion & Bug Fixing

| Hạng mục | File/Thư mục | Ưu tiên | Definition of Done |
| --- | --- | --- | --- |
| Backend production có domain riêng + HTTPS | `eas.json`, `apps/api`, `infra/` | Đã xong | `EXPO_PUBLIC_API_URL` production = `https://learnwebsite.id.vn`; `/api/v1/health` và `/privacy` trả 200 |
| Nghiệm thu luồng chính trên staging | `src/app/**` | P0 | Đăng ký → xác minh email → khoá học → bài → luyện tập → tiến trình chạy trên Android + iOS thật, không crash |
| Nghiệm thu Home/Progress với dữ liệu thật | `(tabs)/index.tsx`, `(tabs)/progress.tsx` | P1 | Số liệu XP/streak/thẻ đến hạn khớp backend trên staging |
| Profile edit | `src/features/auth/components/profile-card.tsx`, `src/features/auth/auth-context.tsx` | Đã xong | Sửa `displayName` qua `PATCH /api/v1/auth/me`, có lỗi/loading |
| Import PDF/OCR gate | `src/features/import` | P1 | PDF 100 trang/25 MiB < 30 s, RAM tăng ≤150 MiB trên máy tầm trung; vượt gate thì báo lỗi rõ |
| Checklist offline R2 + responsive | `docs/archive/mobile/mobile-roadmap-status.md` | P1 | Tất cả checkbox được tick với bằng chứng thiết bị |
| Crash reporting | `src/app/_layout.tsx` | P1 | Lỗi JS/native gửi về dashboard; sourcemap upload trong EAS build |

### Milestone 2 — Store Compliance & Security

| Hạng mục | File/Thư mục | Ưu tiên | Definition of Done |
| --- | --- | --- | --- |
| Terms of Service | `apps/web/src/app/terms/`, `src/app/settings.tsx`, `(auth)/register.tsx` | Đã xong (chờ duyệt nội dung) | Trang `/terms` live; link ở đăng ký + Settings |
| Privacy Policy URL cố định + link ở đăng ký | `apps/web/src/app/privacy`, `(auth)/register.tsx` | P0 | URL production mở được không cần đăng nhập |
| Web URL xoá tài khoản (Google Play) | `apps/web`, `apps/api/src/domains/auth` | P0 | Trang web cho phép yêu cầu xoá; URL điền trong Play Console |
| Xoá/ẩn nội dung của tài khoản đã xoá | `apps/api/src/domains/auth/application/auth.service.ts` | Đã xong | Ngoài soft delete user: khoá học, bộ thẻ, tài liệu, link chia sẻ bị xoá hoặc ẩn; Privacy Policy nêu rõ thời hạn lưu |
| UGC: báo cáo + chặn | `src/features/friends`, `src/features/sharing`, `apps/api` | Đã xong | Report nội dung/người dùng, block user, có quy trình xử lý ≤24h |
| Quyết định Testing mode | `src/lib/testing-mode.ts`, `src/components/server-connection-screen.tsx` | Đã xong | Build production không có nút "Testing" (gate theo `appEnvironment`) hoặc được đổi tên/giải thích rõ là demo |
| Pricing tuân thủ 3.1.1 | `src/app/pricing.tsx`, `src/features/pricing` | P0 | Không có nút/link mua ngoài app; hoặc tích hợp IAP/Play Billing |
| Splash + notifications plugin | `app.json` | Đã xong (code) | `expo-splash-screen`, `expo-notifications` khai trong `plugins`; prebuild sạch |
| Purpose strings & permissions | `app.json` (`ios.infoPlist`, `android.permissions`/`blockedPermissions`) | Đã xong (code) | Chỉ quyền thật sự dùng; mỗi quyền iOS có mô tả tiếng Việt + Anh |
| Privacy manifest + Data safety | `app.json` (`ios.privacyManifests`) | Đã xong (code) | Manifest khai required-reason APIs; form Data safety / App Privacy điền khớp |
| iOS Universal Links | `app.config.js`, `apps/web/public/.well-known/` | Đã xong (cần APPLE_TEAM_ID) | `associatedDomains` + AASA; link `/courses/`, `/decks/`, `/share/` mở app |
| Push credentials | EAS credentials | P1 | Push nhận được trên iOS + Android bản production |
| Dọn dependency | `package.json` | Đã xong | `@expo/ngrok` chuyển sang `devDependencies`; `npx expo-doctor` sạch |
| Ẩn URL máy chủ ở Settings | `src/app/settings.tsx` | Đã xong | Chỉ hiện ở `__DEV__` / preview |

### Milestone 3 — Build, QA & Submission

| Hạng mục | File/Thư mục | Ưu tiên | Definition of Done |
| --- | --- | --- | --- |
| Signing | EAS credentials | P0 | Android upload keystore do EAS quản lý + Play App Signing; iOS distribution cert + provisioning profile |
| Submit config | `eas.json` (`submit.production`) | Đã xong (code; cần ASC App ID + Play key trong EAS) | `ascAppId`, `appleTeamId`, Play service account JSON (ngoài repo), track `internal` |
| Build production | `eas.json`, `.github/workflows/` | Đã xong (`mobile-release.yml`) | `eas build --profile production` ra `.aab` + `.ipa`; job CI production chạy lint/typecheck/test trước build |
| Version strategy | `eas.json` (`appVersionSource`) | Đã xong (`remote`) | Build number tăng tự động, không trùng giữa máy dev và CI |
| QA thiết bị thật | Play Internal testing, TestFlight | P0 | ≥1 Android tầm trung + ≥1 iPhone; cài mới + nâng cấp; dark mode, chữ lớn, TalkBack/VoiceOver; 0 crash trong 3 ngày |
| Tài khoản reviewer | Backend production seed | P0 | Tài khoản có sẵn khoá học/deck, ghi trong App Review Information và Play "App access" |
| Metadata | ASC, Play Console | P0 | Screenshots (6.7", 6.5", iPad nếu `supportsTablet: true`; phone + 7"/10" Play), mô tả, keywords, category, content rating, support URL |
| `supportsTablet` | `app.json` | P1 | Hoặc có screenshot iPad + QA iPad, hoặc tắt |
| Rollout | Play Console, ASC | P2 | Staged rollout 10% → 100%, theo dõi crash-free ≥ 99.5% |
