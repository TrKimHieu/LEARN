# Báo cáo QA — LEARN Mobile

Phiên bản đo: `apps/mobile` 1.0.0 (Expo SDK 58, React Native 0.88). Ngày đo: 2026-12-20.
Kế hoạch gốc: [TEST_PLAN.md](./TEST_PLAN.md).

Quy ước: **Đã đo** = có số liệu chạy thật ở thời điểm lập báo cáo. **Chưa thực hiện** = chưa có kết quả, ô để trống cho người test điền.
Báo cáo này không ghi kết quả cho mục nào chưa chạy.

## 1. Kết quả kiểm thử tự động (đã đo)

| Hạng mục | Lệnh | Kết quả |
| :--- | :--- | :--- |
| Unit + component | `npm test` | 106 suite pass, 634 test pass, 0 lỗi |
| Kiểm tra kiểu | `npx tsc --noEmit` | Không báo lỗi |
| Lint | `npx eslint src --quiet` | Sạch, gồm luật `no-console` |
| Coverage | `npm run test:coverage` | Statements 48,06% · Branches 42,73% · Functions 38,38% · Lines 47,88% (đạt ngưỡng 47/42/38/47; trước Giai đoạn 6 là 44,65%) |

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

## 4. Hiệu năng (release build, thiết bị thật)

| ID | Phép đo | Giá trị | Cách đo |
| :--- | :--- | :--- | :--- |
| PERF-01 | Khởi động nguội (trung vị 5 lần) | Chưa thực hiện | Bấm giờ |
| PERF-02 | Cuộn danh sách dài | Chưa thực hiện | DevTools → Performance, trước/sau khi đổi `FlatList` |
| PERF-03 | Re-render màn Khoá học / Tiến độ | Chưa thực hiện | DevTools → Profiler |
| PERF-04 | Heap sau 20 lần vào/ra màn hình | Chưa thực hiện | DevTools → Memory snapshot |
| PERF-06 | Kích thước bundle | Chưa thực hiện | `npx expo export` |

Điều đã biết từ rà soát code (không phải số đo): mọi danh sách dùng `ScrollView` + `.map()` (không có `FlatList`), không có `React.memo`, ảnh dùng `Image` của RN chứ không phải `expo-image`. Đây là các nguồn nghi ngờ hiệu năng nhưng chưa được chứng minh bằng số đo.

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
| CODE | Dependencies được theo dõi | Một phần | Có `docs/dependencies.md`. Chưa chạy `npm audit` — cần chạy và ghi kết quả |
| RESILIENCE | Che nội dung ở màn hình đa nhiệm / chặn chụp màn hình | Không có | Chưa triển khai; chỉ cần nếu hiển thị dữ liệu nhạy cảm |
| PRIVACY | Khai báo dữ liệu thu thập | Một phần | `privacyManifests` iOS đã khai; chưa thấy thu thập analytics/crash. Chưa có chính sách quyền riêng tư trong repo mobile |

Việc còn lại để đóng các dòng chưa đạt: nút mở Cài đặt cho micro và thông báo, đọc quy tắc sao lưu hệ điều hành, chạy `npm audit` và ghi kết quả.

## 6. Danh sách bug

Chưa có bug nào được ghi nhận từ lần chạy thủ công/E2E (các mục ở mục 2–4 chưa chạy). Phát hiện khi rà soát, chưa phải bug đã tái hiện:

| ID | Mức đề xuất | Mô tả | Trạng thái |
| :--- | :--- | :--- | :--- |
| B-01 | Trung bình | Quyền camera/thư viện ảnh bị chặn vĩnh viễn: không có nút mở Cài đặt | **Đã sửa** + test. Còn lại cho micro và thông báo |
| B-04 | Trung bình | Đường dẫn push dạng `//host` lọt qua kiểm `startsWith('/')` | **Đã sửa** (`safePushPath`) + test |
| B-02 | Thấp | `onSubmit` ở `login.tsx` không có cờ chặn riêng; chống bấm đúp dựa vào việc nút bị khoá sau khi render lại | Mới (cân nhắc thêm `useRef`) |
| B-03 | Trung bình | Danh sách dài dùng `ScrollView` + `.map()`, không ảo hoá | Mới, cần đo (PERF-02) trước khi kết luận |

## 7. Kết luận

Trạng thái hiện tại: **chưa đủ điều kiện gọi là Release Candidate**, vì các mục E2E trên máy, điều kiện khắc nghiệt thủ công, đo hiệu năng release và `npm audit` chưa được thực hiện (xem tiêu chí ở TEST_PLAN mục 9).
Phần tự động hoá đã vững: 634 test pass, typecheck và lint sạch, coverage 48%. Các luồng rủi ro cao nhất (phiên đăng nhập, nộp bài, ôn thẻ, offline, đăng xuất, xoá DB theo tài khoản, deep link độc hại) đều có test và đã qua phép thử phá code.
