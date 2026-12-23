# Báo cáo QA — LEARN Mobile

Phiên bản đo: `apps/mobile` 1.0.0 (Expo SDK 58, React Native 0.88). Ngày đo: 2026-12-23.
Kế hoạch gốc: [TEST_PLAN.md](./TEST_PLAN.md).

Quy ước: **Đã đo** = có số liệu chạy thật ở thời điểm lập báo cáo. **Chưa thực hiện** = chưa có kết quả, ô để trống cho người test điền.
Báo cáo này không ghi kết quả cho mục nào chưa chạy.

## 1. Kết quả kiểm thử tự động (đã đo)

| Hạng mục | Lệnh | Kết quả |
| :--- | :--- | :--- |
| Unit + component | `npm test` | 129 suite pass, 718 test pass, 0 lỗi |
| Kiểm tra kiểu | `npx tsc --noEmit` | Không báo lỗi |
| Lint | `npx eslint src --quiet` | Sạch, gồm luật `no-console` |
| Coverage | `npm run test:coverage` | Statements 55,06% · Branches 50,69% · Functions 44,24% · Lines 55,14% (đạt ngưỡng 47/42/38/47) |

Test thêm ngày 2026-12-23, đều đã thấy đỏ trước khi có mã hoặc khi phá mã: `use-unsaved`, `monitoring`, `query-client-reporting`, `error-boundary`, `crash-tools`, huỷ request trong `api-client` và `stale-response`. Bốn test giao diện (`login-double-tap`, `button-a11y`, `document-list`, `stale-response`) chuyển sang React Native Testing Library; test mới dùng thư viện này, các test cũ còn dùng `react-test-renderer`.

Test bổ sung trong Giai đoạn 6. Cột cuối là kết quả của **phép thử phá code**: sửa tạm code nguồn để làm hỏng hành vi, test phải đỏ, rồi khôi phục và test xanh lại.

| File | Test | Phá code bằng cách | Kết quả khi phá |
| :--- | :---: | :--- | :--- |
| `src/app/__tests__/login-double-tap.test.tsx` | 3 | Bỏ `loading={submitting}` khỏi nút | 1 đỏ |
| `src/features/learning/__tests__/stale-response.test.tsx` | 1 | `queryKey` bỏ `lessonId` | Đỏ |
| `src/lib/offline/__tests__/offline-scenario.test.ts` | 2 | Bỏ `store.remove` sau khi gửi | 1 đỏ |
| `src/features/auth/__tests__/logout-clears-data.test.tsx` | 3 | Bỏ `queryClient.clear()` | 3 đỏ |
| `src/features/exercises/__tests__/submit-exercise.test.tsx` | 5 | (1) Bỏ `sessionKey`, luôn tạo key mới; (2) bỏ `if (!result) return` | (1) 2 đỏ; (2) 1 đỏ |
| `src/features/flashcards/__tests__/card-review-session.test.tsx` | 4 | (1) Bỏ `disabled` của nút chấm; (2) bỏ `confirmPending` | (1) 2 đỏ; (2) 2 đỏ |
| `src/features/offline/__tests__/discard-db.test.tsx` | 6 | (1) Bỏ `deleteAccountDb`; (2) bỏ `setOutboxSink(null)` | (1) 1 đỏ; (2) 1 đỏ |
| `src/app/__tests__/auth-flows.test.tsx` | 16 | (1) Bỏ kiểm tra hai mật khẩu khớp; (2) bỏ gọi `run()` khi xác nhận xoá; (3) bỏ lọc chữ số ở ô mã | (1) 1 đỏ; (2) 2 đỏ; (3) 1 đỏ |
| `src/lib/__tests__/deep-link-hostile.test.ts` | 37 | (1) Bỏ chặn `//host`; (2) cho phép `.` và `%` trong mã link | (1) 1 đỏ; (2) 4 đỏ |
| `src/features/import/__tests__/use-import.test.tsx` (thêm 2) và `src/app/__tests__/course-new.test.tsx` (thêm 2) | 4 | (1) `needsSettings` luôn false; (2) nút không gọi `Linking.openSettings` | (1) 1 đỏ; (2) 1 đỏ |
| `src/features/learning/__tests__/history-pagination.test.tsx` | 2 | (1) Không mã hoá cursor; (2) `getNextPageParam` luôn trả giá trị | (1) 2 đỏ; (2) 2 đỏ |
| `src/components/ui/__tests__/button-a11y.test.tsx` | 5 | `aria-busy` luôn false | 1 đỏ |
| ESLint `no-console` (`eslint.config.js`) | — | Chèn `console.log` vào `api-client.ts` | Lint báo lỗi `no-console` |

Sửa code sản phẩm trong Giai đoạn 6 (có test đi kèm):

1. **PERM-02:** quyền camera / thư viện ảnh bị chặn vĩnh viễn nay hiện nút "Mở Cài đặt" (`use-import.ts`, `app/course/new.tsx`).
2. **SEC-07:** tách `safePushPath` trong `src/lib/deep-link.ts` và dùng ở `app/_layout.tsx`. Trước đó chỉ kiểm `startsWith('/')` nên đường dẫn dạng `//host` lọt qua.

Ghi chú trung thực về quá trình:
- `stale-response.test.tsx` lúc đầu xanh khi chạy riêng nhưng đỏ khi chạy cả bộ vì chưa chờ React Query cập nhật; đã sửa.
- Hai test mới vi phạm luật React Compiler của ESLint (gán biến ngoài trong lúc render); đã sửa để lint sạch.
- Test `history-pagination` ca "trang kế bị lỗi": trạng thái lỗi của React Query không hiện như tôi dự đoán nên chỉ khẳng định điều kiểm chứng được (giữ trang 1, vẫn `hasNextPage`); không khẳng định cờ lỗi.
- Test chống bấm đúp kiểm tra nút bị khoá, không mô phỏng hai chạm cùng một khung hình.

## 2. E2E trên máy (Maestro)

| Luồng | File | Kết quả | Thiết bị / build | Ngày |
| :--- | :--- | :--- | :--- | :--- |
| Đăng nhập + đi qua 6 tab | `.maestro/01-login-tabs.yaml` | Đạt (sau khi sửa kịch bản) | Emulator Android 15 (`nep_capture2`), dev build 21/12 + Metro, API sandbox local | 2026-12-22 |
| Vuốt thẻ | `.maestro/02-flashcard-swipe.yaml` | Đạt | Emulator Android 15 (`nep_capture2`), dev build 21/12 + Metro, API sandbox local | 2026-12-22 |
| Offline (bật/tắt máy bay) | `.maestro/03-offline.yaml` | Đạt (sau khi sửa kịch bản) | Emulator Android 15 (`nep_capture2`), dev build 21/12 + Metro, API sandbox local | 2026-12-22 |
| Deep link | `.maestro/04-deep-link.yaml` | Đạt | Emulator Android 15 (`nep_capture2`), dev build 21/12 + Metro, API sandbox local | 2026-12-22 |
| Đổi tài khoản | `.maestro/05-switch-account.yaml` | Đạt (sau khi sửa tham số) | Emulator Android 15 (`nep_capture2`), dev build 21/12 + Metro, API sandbox local | 2026-12-22 |
| Hộp xác nhận xoá khoá học (nhánh Huỷ) | `.maestro/06-course-delete-dialog.yaml` | Đạt | Emulator Android 15 (`nep_capture2`), dev build 21/12 + Metro, API sandbox local | 2026-12-22 |

Lần chạy 2026-12-23 trên **bản release** (Emulator Android 15, API sandbox local): 7/7 luồng đạt, gồm luồng mới `.maestro/07-cold-link.yaml`. Luồng 02 lần đầu đỏ vì tài khoản thử chỉ còn 1 thẻ đến hạn; đặt lại dữ liệu thì đạt.

Hai luồng mới cần thêm biến: `05` cần `EMAIL_B`, `PASSWORD_B`, `COURSE_A` (tên khoá riêng của tài khoản A); `06` cần `COURSE_ID`. Ghi chú đầu mỗi file.

Ghi chú lần chạy 2026-12-22 (Maestro 2.14.0):

- Chạy trên code đang có trên máy, gồm thay đổi chưa commit. Không phải bản release và không phải điện thoại thật.
- Lần đầu luồng 01 đỏ vì kịch bản tìm tiêu đề "Khoá học" đã bị bỏ khỏi màn Khoá; tiêu đề "Bộ thẻ của bạn" cũng không còn. Đã sửa kịch bản, không sửa code app.
- Lần đầu luồng 05 đỏ vì `maestro.bat` làm mất dấu tiếng Việt trong `-e COURSE_A`. Trên Windows, thay chữ có dấu bằng `.` (giá trị là regex).
- Luồng 04 và 05 được siết thêm bước kiểm để không đạt giả khi màn hình còn trống.
- Luồng 03 chỉ kiểm nhãn Offline và dữ liệu đã lưu. Nộp bài khi mất mạng vẫn cần thử tay (X-01).

Lệnh chạy (cần APK preview đã cài, server chạy, tài khoản có sẵn ít nhất 1 bộ thẻ):

```
maestro test apps/mobile/.maestro -e EMAIL=<email-test> -e PASSWORD=<mật-khẩu-test>
```

## 3. Thử điều kiện khắc nghiệt (thủ công trên máy thật)

Máy test: ______ (hãng, đời, Android/iOS bản nào). Build: ______ (preview APK, ngày build).

| ID | Kịch bản | Kết quả | Ghi chú / bug liên quan |
| :--- | :--- | :--- | :--- |
| X-01 | Chế độ máy bay giữa lúc làm bài, nộp, rồi bật mạng lại | | Kỳ vọng: nộp đúng 1 lần |
| X-02 | Bật mạng chập chờn (tắt/bật máy bay liên tục 5 lần) | | Kỳ vọng: không nộp trùng |
| X-03 | Server timeout (tắt server, mở app) | | Kỳ vọng: hiện màn "không kết nối được máy chủ", có nút thử lại |
| X-04 | Bấm "Nộp" 5 lần liên tiếp thật nhanh | | Kỳ vọng: 1 lần nộp |
| X-05 | Đăng xuất, đăng nhập tài khoản B | | Kỳ vọng: không thấy dữ liệu của A |
| X-06 | Thu hồi quyền camera trong Cài đặt khi app chạy nền, quay lại bấm chụp | | Kỳ vọng: không crash, hướng dẫn mở Cài đặt (hiện **chưa có nút mở Cài đặt**) |
| X-07 | Thu hồi quyền thông báo | | Kỳ vọng: các tính năng khác vẫn chạy |
| X-08 | Đưa app xuống nền 10 phút rồi mở lại | | Kỳ vọng: phiên còn, dữ liệu tự làm mới |
| X-09 | Xoay ngang màn hình, chữ hệ thống 150–200% | | |
| X-10 | Bật TalkBack, đi qua màn đăng nhập và màn ôn thẻ | | |

## 4. Hiệu năng (đo 2026-12-23)

**Điều kiện:** bản release (Hermes, không Metro), APK x86_64, máy ảo Android 15 `sdk_gphone64_x86_64` (RAM 2,5 GB) trên Windows 11, API sandbox local, tắt hiệu ứng cửa sổ. Dữ liệu: một bộ 300 thẻ. Hai bản build chỉ khác một chỗ: `ListScreen` dùng `ScrollView` + `.map()` (cách cũ) hoặc `FlatList` (đang dùng). Đo xen kẽ hai bản, mỗi bản 2 lượt × 3 lần. Máy ảo chỉ dùng để so sánh hai cách làm; **số liệu trải nghiệm vẫn phải đo trên điện thoại thật**.

| ID | Phép đo | `ScrollView` (trước) | `FlatList` (sau) | Từng lần đo |
| :--- | :--- | :--- | :--- | :--- |
| PERF-02 | Dựng màn 300 thẻ, từ lúc bắt đầu render đến khung hình kế tiếp | 364,8 ms | 62,1 ms | Trước: 359,2 · 370,4 · 350,5 · 271,8 · 403,1 · 386,8. Sau: 76,7 · 62,4 · 70,0 · 61,8 · 61,4 · 60,2 |
| PERF-02 | Thời gian khung hình p90 khi cuộn (`gfxinfo`) | 31 ms | 18 ms | Trước: 31 · 31 · 31 · 31 · 34 · 31. Sau: 18 · 18 · 23 · 18 · 18 · 18 |
| PERF-02 | Khung hình giật khi cuộn | 1,16% | 0,58% | Trước: 1,16 · 0,58 · 1,72 · 1,16 · 1,71 · 1,16. Sau: 0,58 cả 6 lần |
| PERF-03 | Số dòng render lúc mở / khi màn cha render lại (Jest, 300 dòng) | 300 / 300 | 20 / 20 | Đếm trực tiếp, không phụ thuộc máy |
| PERF-04 | Bộ nhớ (PSS) sau khi cuộn | 174,4 MB | 167,5 MB | Trước: 174,7 · 173,9 · 174,1 · 175,5 · 175,1 · 173,0. Sau: 167,5 · 167,6 · 165,8 · 166,0 · 168,6 · 167,4 |
| PERF-04 | PSS sau mỗi 10 lần mở/đóng bộ thẻ (50 lần) | Chưa đo | Không tăng đều | 132,8 → 170,2 · 183,3 · 169,6 · 174,6 · 177,6 MB: không thấy dấu hiệu rò rỉ. Chưa chụp heap snapshot |
| PERF-01 | Khởi động nguội (`am start -W`, cài sạch, chưa đăng nhập) | 639,5 ms | 627 ms | Trước: 618 · 683 · 661 · 561 · 584 · 683. Sau: 706 · 609 · 650 · 577 · 566 · 645. Coi như bằng nhau |
| PERF-06 | Kích thước | — | APK x86_64 khoảng 62 MB, bundle Hermes 9,98 MB | Bản đầy đủ mọi kiến trúc sẽ khác |

**Kết luận:** `FlatList` dựng danh sách dài nhanh hơn khoảng 5,9 lần trong điều kiện trên và khung hình khi cuộn ngắn hơn. Không làm app khởi động nhanh hơn.

**Lượt đo bị loại:** lúc đầu bản cũ khởi động 1.430 ms so với 526 ms. Nguyên nhân là cài đè bản build cũ lên bản mới, không phải do mã; cài sạch thì chênh lệch biến mất. Khi đo khởi động phải gỡ app rồi cài lại.

Cách đo: `adb shell am start -W`, `dumpsys gfxinfo`, `dumpsys meminfo`; thời gian dựng danh sách ghi bằng `performance.now()` tạm thêm vào hai bản đo, không có trong mã chính.

Còn lại: PERF-05 (ảnh) chưa đo; app không có lưới ảnh nên chưa cần thumbnail.

## 5. Đối chiếu OWASP MASVS

Nguồn bằng chứng là rà soát mã nguồn ngày 2026-12-19 (không phải kiểm thử xâm nhập). Trạng thái: **Đạt** (có bằng chứng trong code), **Một phần**, **Chưa kiểm**.

| Nhóm | Yêu cầu | Trạng thái | Bằng chứng / ghi chú |
| :--- | :--- | :---: | :--- |
| STORAGE | Không lưu dữ liệu nhạy cảm dạng thô | Đạt | Refresh token chỉ ở `expo-secure-store` (`src/lib/token-store.ts`); access token chỉ ở biến bộ nhớ (`src/lib/api-client.ts`); bản web không ghi token ra localStorage |
| STORAGE | Khoá lưu trữ gắn với môi trường/máy chủ/tài khoản | Đạt | Khoá SecureStore gồm môi trường + origin; tên DB SQLite gồm environment + origin + userId (`src/lib/db/scope.ts`) |
| STORAGE | Dữ liệu cache bị xoá khi đăng xuất | Đạt | `queryClient.clear()` trong `toGuest` (`auth-context.tsx`); test `logout-clears-data.test.tsx`. **Xoá file SQLite đã có test (`discard-db.test.tsx`) |
| STORAGE | Xoá DB theo tài khoản khi đăng xuất | Đạt | `offline-provider.tsx` `discard`; test `discard-db.test.tsx` |
| STORAGE | Cache SQLite không mã hoá | Một phần | DB lưu nội dung học của tài khoản dạng thường. Chấp nhận được nếu không chứa bí mật; cần xác nhận không có token/mật khẩu trong DB |
| STORAGE | Sao lưu hệ điều hành | Chưa kiểm | Manifest build sẵn có `allowBackup="true"` kèm `fullBackupContent` và `dataExtractionRules` trỏ tới quy tắc `secure_store_*`. Chưa mở file quy tắc để xác nhận loại trừ |
| CRYPTO | Không tự cài đặt mã hoá | Đạt | Dùng `expo-secure-store`, `expo-crypto` |
| AUTH | Phiên có hạn, refresh có xoay vòng, chống refresh song song | Đạt | `refreshSession()` single-flight; test trong `api-client.test.ts` |
| AUTH | Đăng xuất vô hiệu hoá phiên ở server | Đạt | Gọi `/auth/logout` kèm refresh token; vẫn xoá cục bộ khi mất mạng (test AUTH-09) |
| AUTH | Quyền truy cập do server quyết định | Một phần | Client chỉ ẩn/hiện route theo `Stack.Protected`. Cần xác nhận API kiểm quyền độc lập (thuộc backend) |
| NETWORK | Chỉ HTTPS ở preview/production | Đạt | `config-policy.js` từ chối HTTP và địa chỉ local; test `api-origin.test.ts` |
| NETWORK | Ghim chứng chỉ (certificate pinning) | Không có | Không tìm thấy trong mã nguồn; không bắt buộc nhưng nên ghi rõ là quyết định có chủ ý |
| NETWORK | Có timeout và xử lý lỗi mạng | Đạt | Timeout 8 giây (`api-client.ts`); test NET-01 |
| PLATFORM | Quyền tối thiểu, lý do rõ ràng | Đạt | Mô tả quyền trong `app.json` (camera, ảnh, micro, NFC); `blockedPermissions` chặn quyền lưu trữ rộng |
| PLATFORM | Deep link và đường dẫn push được kiểm tra đầu vào | Đạt | App Links / Universal Links `autoVerify` (`app.config.js`); `contentPath` chỉ nhận mã `[\w-]`; `safePushPath` chặn `//host`, scheme, ký tự điều khiển. Test `deep-link-hostile.test.ts` (37 ca) |
| PLATFORM | Quyền bị chặn có hướng dẫn mở Cài đặt | Một phần | Camera và thư viện ảnh: có nút "Mở Cài đặt" (có test). Micro (`lib/dictation.ts`) và thông báo chưa có |
| CODE | Không ghi log dữ liệu nhạy cảm | Đạt | Không có `console.*` trong `src`; luật ESLint `no-console: error` giữ lại (đã thử chèn thì lint đỏ) |
| CODE | Chế độ debug/Testing không lọt vào production | Đạt | `testingAvailable()` false ở production; test `testing-mode-production.test.ts` |
| CODE | Dependencies được theo dõi | Một phần | Có `docs/dependencies.md`. `npm audit --omit=dev` 2026-12-23: 0 nghiêm trọng, 27 cao, 30 vừa |
| RESILIENCE | Che nội dung ở màn hình đa nhiệm / chặn chụp màn hình | Không có | Chưa triển khai; chỉ cần nếu hiển thị dữ liệu nhạy cảm |
| PRIVACY | Khai báo dữ liệu thu thập | Một phần | `privacyManifests` iOS đã khai; Dữ liệu crash (Sentry) đã khai trong `app.json` và trang `/privacy` của web |

Việc còn lại để đóng các dòng chưa đạt: nút mở Cài đặt cho micro và thông báo và đọc quy tắc sao lưu hệ điều hành.

## 6. Danh sách bug

Chưa có bug nào được ghi nhận từ lần chạy thủ công/E2E (các mục ở mục 2–4 chưa chạy). Phát hiện khi rà soát, chưa phải bug đã tái hiện:

| ID | Mức đề xuất | Mô tả | Trạng thái |
| :--- | :--- | :--- | :--- |
| B-01 | Trung bình | Quyền camera/thư viện ảnh bị chặn vĩnh viễn: không có nút mở Cài đặt | **Đã sửa** + test. Còn lại cho micro và thông báo |
| B-04 | Trung bình | Đường dẫn push dạng `//host` lọt qua kiểm `startsWith('/')` | **Đã sửa** (`safePushPath`) + test |
| B-02 | Thấp | `onSubmit` ở `login.tsx` không có cờ chặn riêng; chống bấm đúp dựa vào việc nút bị khoá sau khi render lại | Mới (cân nhắc thêm `useRef`) |
| B-03 | Trung bình | Danh sách dài dùng `ScrollView` + `.map()`, không ảo hoá | **Đã sửa** (`ListScreen` dùng `FlatList`), số đo ở mục 4 |
| B-05 | Trung bình | Bấm "Bỏ thay đổi" mà hộp hỏi hiện lại mãi | **Đã sửa** + test hồi quy `use-unsaved.test.tsx` (đỏ khi trả lại mã cũ) |
| B-06 | Thấp | Mở app bằng link lúc app đang tắt thì không có đường về trang chính | Chỉ gặp ở dev build. Bản release và Jest không tái hiện được dù bỏ bản sửa. Giữ bản sửa; `.maestro/07-cold-link.yaml` kiểm hành vi đúng |
| B-07 | Trung bình | Lỗi native khi app đã mở hơn 10 giây để lại màn trắng thay vì đóng app | **Đã sửa** 2026-12-23. Expo nuốt lỗi (`ExpoReactHostFactory.handleInstanceException`); `modules/native-crash` ném lại để Android đóng app. Bản release, máy ảo Android 15: trước khi sửa tiến trình còn sống và màn trắng; sau khi sửa app đóng, mở lại bình thường, mỗi crash đúng 1 báo cáo, crash lúc mất mạng được gửi khi mở lại |

## 7. Theo dõi lỗi (Sentry)

`src/lib/monitoring.ts` gửi lỗi render, lỗi máy chủ 5xx, lỗi JS không bắt được và crash native. Không gửi mất mạng, lỗi 4xx và request bị huỷ. Trước khi gửi, app bỏ email, token, phần truy vấn của URL, `console` và chữ trên màn. Không có `EXPO_PUBLIC_SENTRY_DSN` thì không gửi gì.

Đã kiểm 2026-12-23 trên bản release, máy ảo Android 15, gửi tới **máy chủ Sentry giả chạy trên máy dev**:

| Kịch bản | Kết quả |
| :--- | :--- |
| Tài khoản → "Gửi lỗi thử" | Event ID trên app trùng Event ID nhận được, `handled: true` |
| Tài khoản → "Thử crash ứng dụng" | Nhận `RuntimeException`, `handled: false` |
| Tìm email tài khoản và `Bearer` trong toàn bộ dữ liệu nhận được | Không có |

Chưa kiểm: project Sentry thật, source map trên bản EAS, iOS.

## 8. Kết luận

Trạng thái hiện tại: **chưa đủ điều kiện gọi là Release Candidate**. Còn lại: điều kiện khắc nghiệt thủ công (mục 3), số đo hiệu năng trên điện thoại thật, Sentry thật với source map, và 27 lỗ hổng mức cao, 30 mức vừa mà `npm audit --omit=dev` báo ngày 2026-12-23 cho cả monorepo. 3 lỗ hổng nghiêm trọng (`cross-spawn`, `proxy-addr`, `shell-quote`) đã vá cùng ngày.
