# BÁO CÁO BÀI THỰC HÀNH — CI/CD với GitHub Actions và giám sát ứng dụng

> **Cách dùng file này:** mọi chỗ cần bạn điền đều được đánh dấu `TODO`. Ảnh chụp đặt trong
> `docs/images/` đúng tên ghi trong bảng. Xóa dòng `TODO` sau khi điền xong.
>
> **Khác biệt so với đề:** đề yêu cầu Vercel; dự án này đã có pipeline riêng deploy lên
> **AWS EC2**, nên Phần 4 trình bày theo AWS và ghi rõ phần nào của Vercel không có tương đương.
> Phần 1 áp dụng 3 mức test lên chức năng đăng nhập/đăng ký của LEARN (đề mẫu dùng app Todo).

---

## 1. Thông tin sinh viên và dự án

| Mục | Nội dung |
| :--- | :--- |
| Họ và tên | TODO |
| Mã số sinh viên | TODO |
| Lớp / môn học | TODO (ví dụ: IE104.R11) |
| Repository | https://github.com/TrKimHieu/LEARN — nhánh làm bài: `test/btth-testing` |
| Website production | https://54-206-111-17.sslip.io (AWS EC2, region ap-southeast-2) |
| Ngày hoàn thành | TODO |

**Kiến trúc triển khai:** GitHub Actions → build image → Amazon ECR → AWS SSM gửi lệnh →
EC2 chạy Docker Compose (`infra/onebox`) → Caddy làm reverse proxy cho web (Next.js) và API.
Không dùng Vercel.

---

## 2. Phần 1 — Website và ba mức test

### 2.1. Phạm vi

Ba mức test được viết cho luồng **đăng nhập / đăng ký** của web (`apps/web`), dùng đúng
component và schema thật của dự án (không chép lại logic vào test).

| Mức | Thư mục / file | Số test | Nội dung kiểm tra |
| :--- | :--- | :---: | :--- |
| Unit | `apps/web/src/features/auth/auth-schema.test.ts` | 11 | Biên tên hiển thị 0/1/2/100/101 ký tự; mật khẩu 7/8/72/73; email sai định dạng; chuẩn hoá email chữ thường |
| Giao diện (integration) | `apps/web/src/features/auth/login-view.test.tsx` | 6 | Render form thật; submit rỗng báo lỗi đúng ô + focus; ẩn/hiện mật khẩu; gọi `login()` với email lowercase; lỗi máy chủ; link đăng ký |
| E2E | `apps/web/e2e/auth.spec.ts` | 5 | Chromium thật: `/login`, validate rỗng, toggle mật khẩu, `/register`, `/pricing` |

Tổng test Vitest của `apps/web` sau khi bổ sung: **31 file / 239 test**.

### 2.2. Lệnh chạy

```bash
cd apps/web
npm test            # unit + giao diện
npm run test:e2e    # E2E (Playwright tự build và chạy next start ở cổng 3100)
```

### 2.3. Ảnh minh chứng

| Ảnh | Nội dung cần chụp | Trạng thái |
| :--- | :--- | :--- |
| `docs/images/01-unit-tests.png` | Terminal chạy `npm test`, thấy dòng `Tests 239 passed` | TODO chụp |
| `docs/images/02-ui-tests.png` | Cùng cửa sổ, phần `login-view.test.tsx (6 tests)` xanh | TODO chụp |
| `docs/images/03-e2e-tests.png` | Terminal chạy `npm run test:e2e`, thấy `5 passed` | TODO chụp |

> **Ghi chú kỹ thuật (nếu bị hỏi):** môi trường test giao diện dùng `happy-dom`, không dùng
> `jsdom`, vì cài `jsdom` vào workspace làm `next build` hỏng (`isomorphic-dompurify` kéo
> `jsdom` → `parse5` ESM). Đây là lỗi thật phát hiện trong quá trình làm, đã sửa bằng cách
> đổi environment.

---

## 3. Phần 2 — GitHub Actions chạy test tự động

Workflow: `.github/workflows/web-ci.yml`, job **`verify`**, chạy khi có pull request hoặc push
lên nhánh khác `main` (có lọc theo đường dẫn `apps/web/**`).

```yaml
on:
  pull_request:
  push:
    branches-ignore: [main]
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm run lint && npm run typecheck && npm test && npm run test:tooling && npm run build
        working-directory: apps/web
```

| Ảnh | Nội dung cần chụp | Trạng thái |
| :--- | :--- | :--- |
| `docs/images/04-ci-xanh.png` | Tab Actions, workflow `web-ci` xanh trên PR của nhánh `test/btth-testing` | TODO chụp |
| `docs/images/05-ci-do.png` | PR nhánh `thu-loi` bị đỏ, nút merge bị khoá | TODO tạo nhánh, chụp |
| `docs/images/06-log-test-sai.png` | Log job `verify`, đúng dòng assertion thất bại | TODO chụp |

> Cách tạo ảnh đỏ: tạo nhánh `thu-loi`, đổi một assertion trong
> `apps/web/src/features/auth/auth-schema.test.ts` (ví dụ `'Cần ít nhất 2 ký tự.'` thành
> `'Cần ít nhất 3 ký tự.'`), push và mở PR. Chụp xong thì đóng PR, không merge.

---

## 4. Phần 3 — Pull request và bảo vệ nhánh `main`

### 4.1. Cấu hình bảo vệ nhánh

Vào **Settings → Rules → Rulesets** (hoặc Branches), tạo ruleset cho `main`:

- [ ] Require a pull request before merging (số approval bắt buộc = 0)
- [ ] Require status checks to pass: chọn `web-ci / verify` và `backend-ci / verify`
- [ ] Require branches to be up to date before merging

| Ảnh | Nội dung cần chụp | Trạng thái |
| :--- | :--- | :--- |
| `docs/images/07-ruleset.png` | Màn hình ruleset đang bật cho `main` | TODO chụp |
| `docs/images/08-push-main.png` | Thông báo GitHub từ chối push thẳng lên `main` | TODO chụp |

> Cách chụp ảnh chặn push (an toàn, không thay đổi gì):
> `git push origin test/btth-testing:main` → GitHub trả về `protected branch hook declined`.

### 4.2. Pull request đã merge (yêu cầu ≥ 3)

Repo đã có 51 PR được merge. Ba ví dụ gần nhất:

| PR | Nội dung | Link |
| :--- | :--- | :--- |
| #41 | feat(web): tích hợp GA4 | https://github.com/TrKimHieu/LEARN/pull/41 |
| #40 | fix(web): cải thiện bố cục, điều hướng di động | https://github.com/TrKimHieu/LEARN/pull/40 |
| #39 | feat: vòng học hằng ngày | https://github.com/TrKimHieu/LEARN/pull/39 |

TODO: bổ sung link PR của chính bài này (PR từ nhánh `test/btth-testing`) và ảnh
`docs/images/09-danh-sach-pr.png` (tab Pull requests → Closed/Merged).

---

## 5. Phần 4 — Deploy (thay Vercel bằng AWS)

### 5.1. Mô tả pipeline

1. Merge vào `main` → workflow `backend-release` / `web-release` build image và đẩy lên ECR
   với tag là commit SHA.
2. Workflow deploy assume role OIDC, tải bundle cấu hình lên S3, gửi lệnh qua **AWS SSM**
   (không cần SSH vào máy).
3. EC2 chạy `docker compose` (`infra/onebox`), migration bằng image riêng, Caddy phục vụ
   HTTPS tại `https://54-206-111-17.sslip.io`.
4. Sau deploy có bước smoke test gọi `APP_URL/login` (workflow `web-deploy.yml`).

### 5.2. Khác biệt so với yêu cầu Vercel

| Yêu cầu Vercel | Thực tế trong dự án |
| :--- | :--- |
| Preview riêng cho từng PR | **Không có.** Mỗi PR chỉ chạy CI; muốn xem giao diện phải chạy local hoặc chờ merge |
| Production tự cập nhật sau merge | Có, nhưng chậm hơn Vercel vì phải build image + deploy qua SSM |
| Link `*.vercel.app` | Link `*.sslip.io` trỏ IP EC2 |

> Đây là hạn chế thật của phương án AWS so với Vercel, ghi ra để báo cáo trung thực.

### 5.3. Số liệu cần đo

| Mục | Giá trị | Ghi chú |
| :--- | :--- | :--- |
| Link production | https://54-206-111-17.sslip.io | TODO: xác nhận EC2 đang bật trước khi nộp (hiện port 80/443 đóng) |
| Link preview | Không có | Giải thích ở mục 5.2 |
| Thời điểm bấm merge | TODO (giờ:phút) | Lấy từ PR |
| Thời điểm production cập nhật | TODO (giờ:phút) | Lấy từ lần chạy workflow deploy thành công |
| Tổng thời gian | TODO | `thời điểm cập nhật − thời điểm merge` |

| Ảnh | Nội dung cần chụp | Trạng thái |
| :--- | :--- | :--- |
| `docs/images/10-deploy-xanh.png` | Workflow deploy chạy thành công sau khi merge | TODO chụp |
| `docs/images/11-production.png` | Trang production mở trên trình duyệt | TODO chụp |

---

## 6. Phần mở rộng

### A. Firebase Crashlytics

TODO: nếu không làm, ghi rõ **"Không thực hiện"** và lý do (ví dụ chưa có project Firebase gói Blaze).

Nếu làm, cần: ảnh lỗi thử (`?debug=1`), ảnh issue crash do dữ liệu localStorage hỏng kèm mã
phiên bản, link PR sửa lỗi + test hồi quy, ảnh lỗi đã bắt sau khi sửa.

### B. Firebase Analytics / GA4

Dự án **đã tích hợp GA4** (không phải Firebase SDK):

- `apps/web/src/components/analytics.tsx` — nạp `gtag` khi có biến `GA_MEASUREMENT_ID`.
- `apps/web/src/lib/analytics.ts` — hàm `track()` với 7 sự kiện: `sign_up`, `login`,
  `course_created`, `document_uploaded`, `lessons_generated`, `exercise_submitted`,
  `review_submitted`.
- Không gửi email, tên hay nội dung người dùng lên Analytics.

| Ảnh | Nội dung cần chụp | Trạng thái |
| :--- | :--- | :--- |
| `docs/images/12-debugview.png` | DebugView hiện các sự kiện | TODO chụp (nếu có Measurement ID) |

TODO: bảng số liệu thật + 3 nhận xét + 3 đề xuất (chỉ điền khi có dữ liệu thật).

---

## 7. Kết luận và bài học

- CI là cổng chặn: PR chỉ merge được khi `verify` xanh; `main` được bảo vệ bằng ruleset.
- Test xanh không có nghĩa là production không lỗi: bộ test chỉ phủ những gì đã nghĩ tới.
  Trong quá trình làm đã gặp đúng kiểu lỗi này — thêm `jsdom` làm `next build` hỏng dù toàn bộ
  unit test vẫn xanh, vì không test nào chạy `next build`.
- Dùng AWS thay Vercel đổi đánh đổi: kiểm soát hạ tầng tốt hơn nhưng mất preview theo PR và
  thời gian deploy lâu hơn.

---

## Phụ lục — Trả lời câu hỏi vấn đáp

| Câu hỏi | Trả lời ngắn |
| :--- | :--- |
| Dòng nào quyết định workflow chạy? | Khối `on:` (`pull_request`, `push.branches-ignore`). Bỏ `needs` thì job E2E chạy song song với unit, tốn runner và báo lỗi khó đọc hơn. |
| Vì sao `npm ci` thay `npm install`? | Cài đúng phiên bản trong `package-lock.json`, nhanh và tái lập được; `npm install` có thể tự nâng phiên bản và sửa lock. |
| Preview khác production thế nào? | Preview là bản build của từng nhánh/PR để người viết kiểm tra trước khi merge; production là bản của `main` người dùng thật dùng. Dự án này không có preview. |
| CI đỏ vẫn merge được là sai cấu hình nào? | Chưa bật required status check trong ruleset, hoặc check name không khớp job thật. |
| Vì sao test xanh vẫn crash? | Test chỉ kiểm tra dữ liệu đã nghĩ tới; dữ liệu hỏng từ localStorage/thiếu biến môi trường không có test. Crashlytics cho biết message, stack, phiên bản commit, trình duyệt. |
| Crash khác handled thế nào? | Crash là lỗi không bắt làm hỏng giao diện (trang trắng); handled là lỗi đã bọc try/catch, trang vẫn chạy nhưng có thể chủ động ghi nhận. |
| Sao không gửi tên công việc lên Analytics? | Là dữ liệu cá nhân; chỉ gửi số đếm và mã phân loại để tránh vi phạm riêng tư. |