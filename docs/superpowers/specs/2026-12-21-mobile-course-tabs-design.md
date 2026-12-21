# Mobile: tab Khoá học và màn khoá chia 3 mục

> Đã được thay bằng `2026-12-21-mobile-ux-redesign-design.md`.

## Vì sao

Người dùng (cũng là người làm app) không tìm được chỗ xem mình có khoá nào và quản lý tài liệu bên trong. Danh sách khoá bị ẩn khỏi thanh tab; màn khoá dồn mọi việc vào một trang cuộn dài.

## Mục tiêu

- Thấy mọi khoá bằng một chạm từ bất kỳ tab nào.
- Trong một khoá, mỗi lúc chỉ thấy một nhóm việc.

Ngoài phạm vi: màn bài học, trùng lặp tab Ôn và tab Thẻ, web, API.

## Cách đã cân nhắc

- **A. Tab Khoá học + 3 mục trong màn khoá. Đã chọn.** Chuyển qua lại một chạm.
- **B. Tab Khoá học + màn khoá thành menu.** Gọn hơn, nhưng thêm một chạm và phải lùi ra để đổi mục.
- **C. Chỉ hiện lại tab.** Rẻ, nhưng màn khoá vẫn rối.

Quyết định này đảo lại phần "4 tab" của thiết kế G7 (2026-12-15).

## Thiết kế

### Thanh tab

Học · Khoá học · Ôn · Thẻ · Tiến độ. Route `courses` đã có, chỉ bỏ khỏi `HIDDEN_TABS`. Bảng đổi khoá ở tab Học giữ nguyên.

### Màn khoá (`course/[courseId]`)

- Đầu màn: tên khoá, tiến độ, nút "Học khoá này". Bỏ ảnh bìa lớn và ô "Ngôn ngữ" để phần nội dung lên cao (đề xuất của tôi).
- Bên dưới: `Segmented` **Bài học · Tài liệu · Chia sẻ**, mặc định Bài học.
  - **Bài học:** danh sách bài, đổi thứ tự.
  - **Tài liệu:** nút "Thêm tài liệu", danh sách, thẻ "Sinh bài học" và tiến độ sinh (đề xuất: để ngay dưới tài liệu vì sinh bài đi liền sau khi thêm).
  - **Chia sẻ:** `SharePanel` hiện có.
- Nút ⋯ trên header mở `Sheet`: Ẩn khoá, Hiện lại, Xoá khoá học. Người được chia sẻ thấy: Rời khoá học, Báo cáo vi phạm. Xác nhận trước khi ẩn/xoá/rời giữ nguyên. Bỏ mục "Vùng nguy hiểm".
- Người được chia sẻ: không có thanh 3 mục, chỉ thấy bài học.
- Thêm tài liệu xong vẫn quay về màn khoá, đúng mục Tài liệu đang mở.
- Câu hướng dẫn khi chưa có bài đổi thành chỉ sang mục Tài liệu.

## Kiểm tra

- Cập nhật `tabs.test.ts`, `course-manage.test.tsx`, `course-lessons` (câu hướng dẫn) và test e2e nào dựa vào bố cục cũ.
- Chạy app, chụp ảnh tab Khoá học và cả 3 mục.

## Để người làm tự quyết

Khoảng cách, biểu tượng nút ⋯ (bộ `Icon` chưa có, cần thêm).
