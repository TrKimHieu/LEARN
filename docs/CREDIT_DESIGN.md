# Thiết kế credit (22/12/2026)

Credit thay gói đăng ký. Người dùng nạp tiền để có credit; mỗi lần AI sinh nội dung thì trừ credit.
**1 credit = 1đ.** Tài khoản mới được tặng 10.000 credit, một lần, lúc xác minh email.

## Giá

| Thao tác                                   | Credit |
| ------------------------------------------ | -----: |
| Tạo khoá học (dàn ý cả tài liệu, chương 1) |  5.000 |
| Tạo một chương tiếp theo                   |  3.000 |
| Tạo bộ thẻ nháp                            |  2.000 |

| Gói nạp | Giá (đ) |  Credit |
| ------- | ------: | ------: |
| P20     |  20.000 |  20.000 |
| P50     |  50.000 |  55.000 |
| P100    | 100.000 | 120.000 |
| P200    | 200.000 | 260.000 |

Giá nằm ở `apps/api/src/domains/credits/application/credit-config.ts`. Client chỉ đọc qua `GET /credits`.

## Quy tắc

1. Không tự trừ credit. Chương nền và chương kế tiếp không còn tự sinh; người học bấm mới sinh và mới trừ.
2. Trừ credit và tạo job nằm trong một transaction. Không đủ credit: 402 `INSUFFICIENT_CREDITS`, không có job.
3. Job hỏng (kể cả worker khởi động lại, hàng đợi không nhận): hoàn đủ. Huỷ khi job còn xếp hàng: hoàn đủ.
   Huỷ khi AI đang chạy: không hoàn, vì chi phí đã phát sinh.
4. Mọi thay đổi số dư đi qua `moveCredits` (`packages/db/src/credits.ts`) và ghi một dòng sổ cái `CreditTransaction`.
   `refKey` là duy nhất nên cùng một job hoặc một đơn không thể cộng trừ hai lần. Database chặn số dư âm.
5. Credit không hết hạn, không đổi lại thành tiền.
6. Admin chạy lại job hỏng thì người dùng không bị trừ lần nữa.

## Nạp tiền

- `BILLING_MODE=live`: chuyển khoản qua mã VietQR, SePay báo về `POST /webhooks/sepay` (xác thực `Authorization: Apikey`).
  Khớp đơn bằng mã `LEARN` + 8 ký tự trong nội dung chuyển khoản. Thiếu tiền thì không cộng, admin xử lý tay.
  Đơn quá hạn mà tiền vẫn tới thì vẫn cộng.
- `BILLING_MODE=demo`: nút xác nhận thử nghiệm, không có tiền thật. Production chặn trừ khi `ALLOW_DEMO_CHECKOUT=true`.

Google Play và App Store yêu cầu mua hàng trong ứng dụng cho nội dung số. Chuyển khoản dùng được cho web và APK
cài trực tiếp; bản lên store phải tắt nạp tiền trong app hoặc thêm Play Billing/IAP.

## Bỏ

Gói FREE/PRO/TEAM, `/plans`, `/subscription*`, webhook Stripe. Bảng cũ giữ nguyên trong database, không đọc nữa.
Giới hạn chống lạm dụng còn lại (khi `QUOTAS_ENFORCED=true`): 50 khoá học, 100 tài liệu mỗi tháng.
