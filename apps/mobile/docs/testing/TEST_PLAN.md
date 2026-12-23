# Kế hoạch kiểm thử — LEARN Mobile

Phạm vi: `apps/mobile` (Expo SDK 58, React Native 0.88, expo-router). Tài liệu này là phần thiết kế của
Giai đoạn 6 (QA & Hardening). Kết quả chạy thật được ghi ở [QA_REPORT.md](./QA_REPORT.md).

Quy ước trạng thái trong các bảng:

- **Tự động** — đã có test chạy bằng lệnh, ghi rõ file.
- **Cần viết** — chưa có, nằm trong kế hoạch.
- **Thủ công** — phải thử trên thiết bị thật, không tự động hoá được hợp lý.

## 1. Mục tiêu

1. Chứng minh các luồng cốt lõi (đăng nhập, học, ôn thẻ, nộp bài, offline) hoạt động đúng.
2. Chứng minh app chịu được điều kiện xấu: mất mạng, timeout, bấm liên tục, hết phiên, đổi tài khoản, thu hồi quyền.
3. Chứng minh không rò rỉ token, mật khẩu hay dữ liệu cá nhân (đối chiếu OWASP MASVS).
4. Có số đo hiệu năng trên **release build** và thiết bị thật, không chỉ chạy ở chế độ dev.
5. Có tiêu chí rõ ràng để quyết định bản nào được gọi là Release Candidate (RC).

Ngoài phạm vi: kiểm thử backend (có bộ test riêng ở `LEARN-fullsuite/apps/api`), kiểm thử tải server.

## 2. Chiến lược: kim tự tháp kiểm thử

| Tầng | Công cụ | Kiểm tra gì | Chạy khi nào | Mục tiêu tỉ trọng |
| :--- | :--- | :--- | :--- | :---: |
| Unit | Jest (`jest-expo`) | Hàm thuần: định dạng, schema Zod, SM-2/lịch ôn, outbox, deep link, chính sách config | Mỗi lần commit | ~60% |
| Component / tích hợp | `react-test-renderer` + mock | Màn hình: loading/empty/error/retry, bấm đúp, form, luồng auth, race condition | Mỗi lần commit | ~30% |
| E2E trên máy | Maestro (`.maestro/`) | Luồng người dùng thật trên app đã cài | Trước mỗi RC | ~8% |
| Thủ công có checklist | Thiết bị thật | Quyền hệ điều hành, NFC/Bluetooth, thông báo, hiệu năng release | Trước mỗi RC | ~2% |

Nguyên tắc:

- Test thấp rẻ và nhanh, nên viết nhiều. Test cao đắt và chậm, chỉ giữ cho luồng cốt lõi.
- Mỗi test mới phải **qua được phép thử phá code**: sửa tạm code để làm hỏng hành vi, test phải đỏ; trả lại code, test phải xanh. Test không đỏ khi code hỏng là test vô dụng.
- Test không được phụ thuộc thứ tự chạy hay thời gian thật. Dùng promise giả (deferred) và fake timers, không dùng `sleep`.
- Test mới viết sau khi code đã xong (characterization test): ghi lại hành vi hiện đúng để chống hồi quy. Phần việc mới từ nay làm test trước.

## 3. Hiện trạng đo được (ngày 2026-12-20)

| Chỉ số | Giá trị |
| :--- | :--- |
| Jest | 106 suite, 634 test, tất cả pass |
| `tsc --noEmit` | Không báo lỗi |
| Coverage tổng (statements) | 48,06% (branches 42,73%; functions 38,38%; lines 47,88%). Trước Giai đoạn 6: 44,65% |
| ESLint | `npx eslint src --quiet` sạch, gồm luật `no-console` |
| E2E Maestro | 4 luồng: đăng nhập + 5 tab, vuốt thẻ, offline, deep link |
| E2E Playwright (web) | `e2e/run.mjs` — chạy bản web, **không** thay thế test trên máy thật |

Coverage theo thư mục (statements, chỉ liệt kê nhóm có hơn 40 câu lệnh), từ thấp đến cao:

| Thư mục | Coverage | Nhận xét |
| :--- | :---: | :--- |
| `app/admin`, `app/deck`, `components` (gốc) | 0% | Chưa có test nào |
| `features/documents` | 3% | Tải tài liệu lên |
| `app` (gốc), `app/(auth)` | 11%, 18% | Màn đăng ký, quên mật khẩu, cài đặt, thông báo |
| `components/mascot` | 22% | Chủ yếu hình ảnh, ưu tiên thấp |
| `app/course` | 23% | Chi tiết khoá học, bài học |
| `features/ai`, `flashcards`, `sharing`, `feedback`, `notifications` | 24–33% | Ưu tiên cao: flashcards, sharing |
| `features/exercises` | 40% | Ưu tiên cao: nộp bài là luồng cốt lõi |
| `features/auth` | 46% | Ưu tiên cao: bảo mật |
| `lib/offline`, `components/ui`, `features/reviews`, `features/import`, `lib`, `features/offline` | 78–88% | Đã tốt |

Nhận định: phần lõi hạ tầng (API client, offline, token) đã được test kỹ. Phần yếu là **màn hình và luồng người dùng**.

## 4. Ngưỡng chất lượng (quality gates)

| Cổng | Điều kiện |
| :--- | :--- |
| Mỗi commit | `npm test` xanh toàn bộ; `npm run typecheck` không lỗi |
| Coverage | `npm run test:coverage` không giảm dưới ngưỡng trong `package.json` (hiện 47/42/38/47); nâng dần theo lộ trình mục 8 |
| Release Candidate | Mục 9 đạt đủ |

## 5. Môi trường, thiết bị, dữ liệu

| Hạng mục | Quy định |
| :--- | :--- |
| Máy test tối thiểu | 1 điện thoại Android thật (ghi rõ hãng, đời máy, Android bao nhiêu). 1 máy iOS nếu có. |
| Build để đo | **Release/preview APK** (`npm run build:apk`), không đo trên dev client |
| Tài khoản | Dùng tài khoản seed theo `LOCAL_TEST_ACCOUNT.md`; tạo thêm tài khoản thứ hai để test đổi tài khoản |
| Backend | Server thật của môi trường preview, hoặc `npm run mock` cho test cục bộ |
| Mạng | Wi-Fi tốt, 3G giả lập, chế độ máy bay, và mạng chập chờn (bật tắt máy bay giữa thao tác) |
| Dữ liệu | Có sẵn: khoá học nhiều bài, ít nhất 1 bộ thẻ, lịch sử dài (trên 100 mục) để thử hiệu năng |

## 6. Test case chi tiết

Cột **Ưu tiên**: P0 = hỏng là không phát hành được; P1 = quan trọng; P2 = nên có.

### 6.1 Xác thực và phiên (AUTH)

| ID | Kịch bản | Kết quả mong đợi | Ưu tiên | Loại | Trạng thái |
| :--- | :--- | :--- | :---: | :--- | :--- |
| AUTH-01 | Đăng nhập đúng | Vào app, thấy 5 tab | P0 | Maestro | Tự động: `.maestro/01-login-tabs.yaml` |
| AUTH-02 | Đăng nhập sai mật khẩu | Hiện lỗi, nút mở khoá để thử lại | P0 | Component | Tự động: `login-double-tap.test.tsx` |
| AUTH-03 | Email/mật khẩu sai định dạng | Không gọi server | P1 | Component | Tự động: `login-double-tap.test.tsx` |
| AUTH-04 | Bấm "Đăng nhập" liên tục khi mạng chậm | Server nhận đúng 1 lần, nút bị khoá | P0 | Component | Tự động: `login-double-tap.test.tsx` |
| AUTH-05 | Nhiều request cùng dính 401 | Chỉ 1 lần refresh token, tất cả thành công | P0 | Unit | Tự động: `lib/__tests__/api-client.test.ts` |
| AUTH-06 | Refresh bị từ chối | Xoá token, về màn đăng nhập | P0 | Unit | Tự động: `api-client.test.ts` |
| AUTH-07 | Mất mạng lúc refresh | Giữ token, không đá người dùng ra | P0 | Unit | Tự động: `api-client.test.ts` |
| AUTH-08 | Đăng xuất | Gọi server, xoá token, xoá cache, về khách | P0 | Component | Tự động: `logout-clears-data.test.tsx` |
| AUTH-09 | Đăng xuất khi mất mạng | Vẫn xoá sạch trên máy | P0 | Component | Tự động: `logout-clears-data.test.tsx` |
| AUTH-10 | Phiên hết hạn giữa chừng | Về khách, cache sạch | P0 | Component | Tự động: `logout-clears-data.test.tsx` |
| AUTH-11 | Đăng xuất rồi đăng nhập tài khoản khác | Không thấy dữ liệu tài khoản cũ (cả SQLite) | P0 | Component + Maestro | Tự động (logic): `logout-clears-data.test.tsx`, `offline/__tests__/discard-db.test.tsx`. Maestro: `.maestro/05-switch-account.yaml` **đã viết, chưa chạy** |
| AUTH-12 | Đăng ký rồi xác minh email bằng mã | Vào app sau khi nhập đúng mã; sai mã thì báo lỗi | P1 | Component | Tự động: `app/__tests__/auth-flows.test.tsx` (đăng ký, xác minh, gửi lại mã) |
| AUTH-13 | Đặt lại mật khẩu | Thiếu mã, hai mật khẩu không khớp, quá ngắn thì báo lỗi; hợp lệ thì gọi server | P1 | Component | Tự động: `auth-flows.test.tsx`. Màn *quên mật khẩu* (gửi email) chưa có test |
| AUTH-14 | Chưa đăng nhập mở deep link vào trang trong app | Về đăng nhập, sau khi vào được thì mở đúng trang | P1 | Component | Tự động: `lib/__tests__/deep-link-flow.test.tsx`; Maestro `04-deep-link.yaml` |
| AUTH-15 | Xoá tài khoản | Cần mật khẩu và hộp xác nhận; sai mật khẩu báo lỗi | P1 | Component | Tự động: `auth-flows.test.tsx` |

### 6.2 Học tập, bài tập, ôn thẻ (LEARN / REVIEW)

| ID | Kịch bản | Kết quả mong đợi | Ưu tiên | Loại | Trạng thái |
| :--- | :--- | :--- | :---: | :--- | :--- |
| LRN-01 | Mở bài A chậm rồi chuyển sang bài B, A về sau | Màn hình vẫn hiện B | P0 | Component | Tự động: `learning/__tests__/stale-response.test.tsx` |
| LRN-02 | Danh sách khoá học: loading, rỗng, lỗi + thử lại | Mỗi trạng thái hiện đúng | P0 | Component | Tự động: `app/__tests__/courses-tab.test.tsx` |
| LRN-03 | Nộp bài thành công | POST đúng đường dẫn, làm mới tiến độ | P0 | Component | Tự động: `exercises/__tests__/submit-exercise.test.tsx` |
| LRN-04 | Nộp lại trong cùng phiên | `Idempotency-Key` giữ nguyên; mỗi lượt mới một key khác | P0 | Component | Tự động: `submit-exercise.test.tsx` |
| LRN-05 | Mỗi loại câu hỏi (`question-types/*`) | Chấm đúng/sai, hiện đáp án | P1 | Unit | **Cần viết** theo từng loại |
| LRN-06 | Ôn thẻ: chấm Thuộc / Chưa thuộc | Sang thẻ kế; lỗi thì giữ thẻ và gửi lại đúng key; đang gửi thì khoá nút | P0 | Component | Tự động: `flashcards/__tests__/card-review-session.test.tsx` (+ `review-session.test.ts`, `flashcards-api.test.tsx`) |
| LRN-07 | Vuốt thẻ phải / trái | Chấm đúng hướng | P1 | Maestro | Tự động: `.maestro/02-flashcard-swipe.yaml` |
| LRN-08 | Tạo, sửa, xoá khoá học (CRUD) | Danh sách cập nhật; có xác nhận trước khi xoá | P1 | Component + Maestro | Một phần: `course-new.test.tsx`, `course-manage.test.tsx`. Maestro: `.maestro/06-course-delete-dialog.yaml` (chỉ nhánh Huỷ) **đã viết, chưa chạy**. Chưa có luồng tạo khoá end-to-end vì cần chọn tệp từ hệ điều hành |
| LRN-09 | Nhập tài liệu (PDF/ảnh) rồi sinh khoá | Báo tiến độ, xử lý huỷ và lỗi | P1 | Unit + thủ công | Một phần: `features/import` (79%); `features/documents` (3%) **Cần viết** |
| LRN-10 | Lịch sử: tải thêm trang | Nối trang theo cursor đã mã hoá, dừng khi hết trang, giữ trang cũ khi lỗi | P2 | Unit | Tự động: `learning/__tests__/history-pagination.test.tsx` |

### 6.3 Offline và độ tin cậy (OFF / NET)

| ID | Kịch bản | Kết quả mong đợi | Ưu tiên | Loại | Trạng thái |
| :--- | :--- | :--- | :---: | :--- | :--- |
| OFF-01 | Nộp bài khi mất mạng | Xếp hàng chờ, không báo lỗi | P0 | Unit | Tự động: `lib/offline/__tests__/offline-scenario.test.ts` |
| OFF-02 | Vẫn mất mạng khi đồng bộ | Hàng chờ giữ nguyên, không mất bài nộp | P0 | Unit | Tự động: `offline-scenario.test.ts` |
| OFF-03 | Có mạng lại | Gửi đúng 1 lần, đúng `Idempotency-Key` | P0 | Unit | Tự động: `offline-scenario.test.ts` |
| OFF-04 | Hai lần đồng bộ cùng lúc | Mỗi mục chỉ gửi 1 lần | P0 | Unit | Tự động: `offline-scenario.test.ts`, `outbox.test.ts` |
| OFF-05 | Server trả 4xx cho mục trong hàng chờ | Bỏ mục, chạy tiếp mục sau | P1 | Unit | Tự động: `outbox.test.ts` |
| OFF-06 | Đăng xuất khi còn việc chưa gửi | Cố gửi; còn sót thì hỏi người dùng | P0 | Unit | Tự động: `features/offline/__tests__/logout-guard.test.ts` |
| OFF-07 | Bật chế độ máy bay khi đang dùng | Hiện nhãn "Offline", dữ liệu đã lưu vẫn xem được; tắt thì nhãn biến mất | P0 | Maestro | Tự động: `.maestro/03-offline.yaml` |
| OFF-10 | Tải khoá về máy, tắt app, mở lại khi mất mạng | Bài học, bài tập, đáp án mở được, không gọi mạng | P0 | Unit | Tự động: `lib/offline/__tests__/course-download.test.ts` |
| OFF-11 | Tạo, sửa, xoá, ôn thẻ khi mất mạng | Thấy kết quả ngay; có mạng thì gửi đúng thứ tự, không tạo trùng | P0 | Unit | Tự động: `flashcards/__tests__/offline-cards.test.tsx`, `outbox.test.ts` |
| OFF-12 | Luyện tập và luyện lỗi sai khi mất mạng | Chấm ngay trên máy, lượt làm nằm trong hàng chờ | P0 | Unit | Tự động: `local-grade.test.ts`, `submit-exercise.test.tsx`, `mistakes-api.test.tsx` |
| NET-01 | Server không trả lời | Timeout 8 giây, không xoá phiên | P0 | Unit | Tự động: `api-client.test.ts` |
| NET-02 | Server trả 5xx | Hiện màn "không kết nối được máy chủ"; có nút thử lại | P1 | Component | **Cần viết** |
| NET-03 | Đăng xuất xoá file SQLite theo tài khoản | Đóng và xoá DB + thư mục tệp gốc; đổi tài khoản mở DB khác | P0 | Component | Tự động: `offline/__tests__/discard-db.test.tsx` |

### 6.4 Quyền hệ điều hành (PERM)

| ID | Kịch bản | Kết quả mong đợi | Ưu tiên | Loại | Trạng thái |
| :--- | :--- | :--- | :---: | :--- | :--- |
| PERM-01 | Từ chối quyền camera / thư viện ảnh lần đầu | Thông báo rõ, không mở camera | P0 | Component | Tự động: `features/import/__tests__/use-import.test.tsx` |
| PERM-02 | Từ chối vĩnh viễn (`canAskAgain = false`) | Có nút "Mở Cài đặt" gọi `Linking.openSettings()` | P0 | Component | Tự động: `use-import.test.tsx`, `app/__tests__/course-new.test.tsx`. **Đã sửa code** (`needsSettings` trong `use-import.ts`, nút ở `app/course/new.tsx`). Mic: hộp thoại có nút này (`dictation.test.tsx`). Thông báo chưa kiểm |
| PERM-03 | Từ chối quyền thông báo | Mọi tính năng khác vẫn chạy | P1 | Unit | Một phần: `lib/__tests__/notifications.test.ts` |
| PERM-04 | Thu hồi quyền khi app đang chạy (vào Cài đặt thu hồi rồi quay lại) | Không crash; lần dùng kế hỏi/giải thích lại | P1 | Thủ công | **Thủ công** |
| PERM-05 | Huỷ giữa chừng khi chụp/chọn ảnh | Về trạng thái ban đầu | P1 | Component | Một phần trong `use-import.ts` (có xử lý `canceled`) |

### 6.5 Bảo mật (SEC) — xem thêm checklist MASVS trong QA_REPORT

| ID | Kịch bản | Kết quả mong đợi | Ưu tiên | Loại | Trạng thái |
| :--- | :--- | :--- | :---: | :--- | :--- |
| SEC-01 | Refresh token lưu ở đâu | Chỉ ở SecureStore, khoá theo origin; web thì chỉ ở bộ nhớ | P0 | Unit | Tự động: `lib/__tests__/token-store.test.ts` |
| SEC-02 | Access token | Chỉ ở bộ nhớ, không ghi đĩa | P0 | Rà soát code | Đã rà: `api-client.ts` (xem QA_REPORT) |
| SEC-03 | Log chứa token/mật khẩu/PII | Không có | P0 | Lint | Tự động: luật `no-console: error` trong `eslint.config.js`; đã thử chèn `console.log` thì lint đỏ |
| SEC-04 | Production chỉ HTTPS, không trỏ localhost | Cấu hình sai thì build hỏng | P0 | Unit | Tự động: `lib/__tests__/api-origin.test.ts` |
| SEC-06 | Tham số deep link bị giả mạo | Link lạ/độc không mở màn trong app | P1 | Unit | Tự động: `lib/__tests__/deep-link-hostile.test.ts` (`..`, `%2F`, ký tự lạ, mã share sai dạng) |
| SEC-07 | Push chứa `data.url` lạ | Chỉ nhận đường dẫn trong app | P1 | Unit | Tự động: `deep-link-hostile.test.ts`. **Đã sửa code**: tách `safePushPath` (chặn `//host`, `\\`, scheme, ký tự điều khiển); trước đó chỉ kiểm `startsWith('/')` nên `//host` lọt qua |
| SEC-08 | Sao lưu hệ điều hành chứa dữ liệu nhạy cảm | Cấu hình loại SecureStore khỏi sao lưu | P1 | Rà soát | **Thủ công** (xem QA_REPORT) |

### 6.6 Hiệu năng (PERF) — chỉ đo trên release build, thiết bị thật

| ID | Kịch bản | Cách đo | Ngưỡng đề xuất | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| PERF-01 | Khởi động nguội đến màn chính | `adb shell am start -W` trên bản cài sạch, 6 lần, lấy trung vị | Dưới 3 giây trên máy tầm trung | Đã đo trên máy ảo; điện thoại thật chưa |
| PERF-02 | Cuộn danh sách dài (100+ khoá/lịch sử) | React Native DevTools → Performance; xem số khung hình rớt | Không giật rõ rệt; so sánh trước/sau khi đổi `FlatList` | Thủ công, **làm cùng việc đổi `FlatList`** |
| PERF-03 | Re-render thừa ở màn Khoá học, Tiến độ | DevTools → Profiler, ghi thao tác kéo làm mới | Mỗi item không render lại khi dữ liệu không đổi | Thủ công |
| PERF-04 | Rò rỉ bộ nhớ khi vào/ra màn hình 20 lần | DevTools → Memory → Heap snapshot trước/sau | Bộ nhớ trở về xấp xỉ ban đầu | Thủ công |
| PERF-05 | Ảnh bìa/ảnh trích chữ | Kích thước ảnh tải so với kích thước hiển thị | Dùng thumbnail (`expo-image`) nếu có lưới ảnh | Chưa cần: app chưa có lưới ảnh |
| PERF-06 | Kích thước bundle | `npx expo export` rồi xem dung lượng | Ghi lại làm mốc, không đặt ngưỡng cứng | Thủ công |

Cách chạy chi tiết: build `npm run build:apk` → cài lên máy → mở `npx expo start` không cần; mở Hermes bằng React Native DevTools
(nhấn `j` ở Metro với dev build) chỉ phục vụ phân tích; **số đo ghi vào báo cáo phải lấy từ release/preview build**.

### 6.7 Khả năng truy cập (A11Y)

| ID | Kịch bản | Kết quả mong đợi | Ưu tiên | Loại | Trạng thái |
| :--- | :--- | :--- | :---: | :--- | :--- |
| A11Y-01 | Bật Giảm chuyển động | Animation trang trí dừng | P1 | Component | Một phần: có hook `useReducedMotion`; **Cần viết** test cho nút và Celebrate |
| A11Y-02 | Màu chữ đủ tương phản (sáng/tối) | Đạt ngưỡng | P1 | Unit | Tự động: `theme/__tests__/tokens.test.ts` |
| A11Y-03 | TalkBack/VoiceOver đọc được nút chính | Nhãn đúng, trạng thái disabled/busy được báo | P1 | Component + thủ công | Tự động (thuộc tính): `components/ui/__tests__/button-a11y.test.tsx`. Đọc thật bằng TalkBack: **Thủ công** |
| A11Y-04 | Chữ hệ thống phóng to 150–200% | Layout không vỡ | P1 | Thủ công | **Thủ công** |
| A11Y-05 | Bản web: axe không lỗi nghiêm trọng | Báo cáo axe sạch | P2 | Playwright | Tự động: `e2e/run.mjs` |

## 7. Việc còn lại

Đã viết trong Giai đoạn 6: 14 file test mới (xem QA_REPORT mục 1). Còn lại:

1. Chạy Maestro trên thiết bị: 4 luồng cũ và 2 luồng mới (`05`, `06`); ghi kết quả vào QA_REPORT.
2. Test cho màn *quên mật khẩu* (gửi email) và `features/sharing` (coverage 30%), `features/documents` (3%).
3. Nút mở Cài đặt cho quyền thông báo.
4. Test hiển thị lỗi 5xx (NET-02) ở `app/_layout.tsx` (màn "Không kết nối được máy chủ" nằm trong `RootNavigator`, chưa tách ra).
5. Test từng loại câu hỏi (LRN-05): `answers.test.ts` và `arrange.test.ts` đã có; các component `question-types/*` chưa.
6. Toàn bộ mục **Thủ công** và PERF.

Mỗi file test mới đi kèm một phép thử phá code, ghi trong QA_REPORT.

## 8. Lộ trình nâng coverage

| Mốc | Statements | Cách đạt |
| :--- | :---: | :--- |
| Hiện tại | 48,06% | Đã làm: nộp bài, ôn thẻ, auth phụ, DB theo tài khoản, quyền, deep link xấu, phân trang |
| Mốc 1 | 55% | Test `features/sharing`, `features/documents`, `app/course` |
| Mốc 2 | 65% | Test `app/admin`, `app/deck`, `components` gốc, các `question-types/*` |

Không ép coverage cho `components/mascot` (hình ảnh) và các file sinh tự động (`*.generated.ts`, đã loại khỏi báo cáo).

## 9. Tiêu chí Release Candidate

Một bản chỉ được gọi là RC khi đủ tất cả:

1. `npm test` xanh, `npm run typecheck` sạch, `npm run test:coverage` đạt ngưỡng.
2. Toàn bộ test P0 trong mục 6 ở trạng thái Tự động đều pass; các mục **Thủ công** P0 đã chạy và ghi kết quả vào QA_REPORT.
3. Các luồng Maestro `.maestro/*.yaml` pass trên **APK preview đã cài**, ghi rõ máy dùng.
4. Không còn bug mức **Nghiêm trọng** hay **Cao** đang mở (định nghĩa mục 10).
5. Checklist MASVS trong QA_REPORT không còn dòng "Không đạt" chưa có kế hoạch xử lý.
6. Số đo hiệu năng PERF-01..04 đã ghi từ release build.

## 10. Quy trình ghi và xử lý bug

| Mức | Định nghĩa | Ví dụ | Xử lý |
| :--- | :--- | :--- | :--- |
| Nghiêm trọng | Crash, mất dữ liệu, lộ dữ liệu/token | Dữ liệu tài khoản A hiện sang tài khoản B | Chặn RC, sửa ngay |
| Cao | Luồng cốt lõi hỏng nhưng có đường vòng | Không nộp được bài khi vừa có mạng lại | Chặn RC |
| Trung bình | Sai nhưng không chặn việc học | Nhãn sai, lỗi hiển thị ở một màn phụ | Sửa trước bảo vệ nếu kịp |
| Thấp | Thẩm mỹ, góp ý | Lệch vài pixel | Ghi lại |

Mỗi bug ghi: ID, mức, các bước tái hiện, kết quả thực tế so với mong đợi, máy/bản build, ảnh hoặc video, trạng thái (Mới / Đang sửa / Đã sửa / Đã kiểm lại).
Bug sửa xong phải có **test hồi quy** chứng minh lỗi không quay lại.

## 11. Rủi ro và giới hạn

- Test component dùng mock (API, router, theme), nên không chứng minh được giao diện đẹp hay đúng trên máy thật. Vì vậy cần Maestro và checklist thủ công.
- Maestro cần thiết bị hoặc giả lập Android đã cài APK và một server đang chạy; luồng offline cần quyền bật máy bay trên máy.
- Playwright (bản web) khác engine với bản native, không dùng làm bằng chứng cho hành vi native.
- Tài liệu này mô tả kế hoạch; mục nào ghi **Cần viết** hoặc **Thủ công** chưa có kết quả cho đến khi QA_REPORT ghi nhận.
