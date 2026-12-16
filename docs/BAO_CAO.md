# BÁO CÁO BÀI THỰC HÀNH — CI/CD với GitHub Actions và giám sát ứng dụng

## Thông tin sinh viên và dự án

| Mục | Nội dung |
| :--- | :--- |
| Họ và tên | Trần Quang Minh |
| Mã số sinh viên | 24521088 |
| Lớp / môn học |  IE104.R11 |
| Repository | https://github.com/TrKimHieu/LEARN — nhánh làm bài: `test/btth-testing` |
| Website production | https://learnwebsite.id.vn/ |
| Ngày hoàn thành | 16/12/2026 |

## Phần 1 — Website và ba mức test

### 1.1. Phạm vi

Ba mức test được viết cho luồng **đăng nhập / đăng ký** của web (`apps/web`), dùng đúng
component và schema thật của dự án (không chép lại logic vào test).

| Mức | Thư mục / file | Số test | Nội dung kiểm tra |
| :--- | :--- | :---: | :--- |
| Unit | `apps/web/src/features/auth/auth-schema.test.ts` | 11 | Biên tên hiển thị 0/1/2/100/101 ký tự; mật khẩu 7/8/72/73; email sai định dạng; chuẩn hoá email chữ thường |
| Giao diện (integration) | `apps/web/src/features/auth/login-view.test.tsx` | 6 | Render form thật; submit rỗng báo lỗi đúng ô + focus; ẩn/hiện mật khẩu; gọi `login()` với email lowercase; lỗi máy chủ; link đăng ký |
| E2E | `apps/web/e2e/auth.spec.ts` | 5 | Chromium thật: `/login`, validate rỗng, toggle mật khẩu, `/register`, `/pricing |

### 1.2. Ảnh minh chứng

| Ảnh | Nội dung cần chụp | Trạng thái |
| :--- | :--- | :--- |
| `docs/images/1.PNG` | Terminal chạy `npm test`, thấy dòng `Tests 239 passed` | Hoàn thành |
| `docs/images/2.PNG` | Cùng cửa sổ, phần `login-view.test.tsx (6 tests)` xanh | Hoàn thành |
| `docs/images/3.PNG` | Terminal chạy `npm run test:e2e`, thấy `5 passed` | Hoàn thành |

## 2. Phần 2 — GitHub Actions chạy test tự động

| Ảnh | Nội dung cần chụp | Trạng thái |
| :--- | :--- | :--- |
| `docs/images/4.PNG` | Tab Actions, workflow `web-ci` xanh trên PR của nhánh `test/btth-testing` | Hoàn thành |
| `docs/images/5.PNG` | PR nhánh `thu-loi` bị đỏ, nút merge bị khoá | Hoàn thành |

## 3. Phần 3 — Pull request và bảo vệ nhánh `main
| PR | Nội dung | Link |
| :--- | :--- | :--- |
| #41 | feat(web): tích hợp GA4 | https://github.com/TrKimHieu/LEARN/pull/41 |
| #40 | fix(web): cải thiện bố cục, điều hướng di động | https://github.com/TrKimHieu/LEARN/pull/40 |
| #39 | feat: vòng học hằng ngày | https://github.com/TrKimHieu/LEARN/pull/39 |

## 4. Phần 4 — Deploy (thay Vercel bằng AWS)
| Ảnh | Nội dung cần chụp | Trạng thái |
| :--- | :--- | :--- |
| `docs/images/6.PNG` | Workflow deploy chạy thành công sau khi merge | Hoàn thành |
| `docs/images/7.PNG` | Trang production mở trên trình duyệt | Hoàn thành |

---

## 5. Phần mở rộng

### A. Firebase Crashlytics

**Không thực hiện.** Lý do: chưa có project Firebase gói Blaze; Crashlytics cho web còn ở giai đoạn preview; và dự án là Next.js triển khai
bằng Docker trên AWS, cần sửa Dockerfile và pipeline để đưa cấu hình Firebase vào lúc
build.

### B. Firebase Analytics / GA4

Dự án **đã tích hợp GA4** (không phải Firebase SDK):

- `apps/web/src/components/analytics.tsx` — nạp `gtag` khi có biến `GA_MEASUREMENT_ID`.
- `apps/web/src/lib/analytics.ts` — hàm `track()` với 7 sự kiện: `sign_up`, `login`,
  `course_created`, `document_uploaded`, `lessons_generated`, `exercise_submitted`,
  `review_submitted`.
- Không gửi email, tên hay nội dung người dùng lên Analytics.