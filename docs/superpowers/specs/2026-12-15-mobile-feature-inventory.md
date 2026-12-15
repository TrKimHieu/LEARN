# Mobile: kiểm kê tính năng và luồng màn hình (trước khi thiết kế lại)

Ngày: 2026-12-15. Nguồn: code `apps/mobile/src/app` sau G6.
Mục đích: liệt kê đủ tính năng hiện có, chỗ vào và luồng đi, để thiết kế lại luồng màn hình từ đầu.
Chốt từ người dùng: việc chính khi mở app là **học tiếp khoá đang học**.

## 1. Danh sách tính năng (theo nhóm)

### A. Tài khoản

- Đăng ký, đăng nhập, xác minh email bằng mã.
- Quên mật khẩu bằng mã gửi qua thư, hoặc đặt lại qua đường dẫn.
- Đổi mật khẩu, xoá tài khoản (cần nhập mật khẩu).
- Gói dịch vụ / bảng giá (xem gói, gói hiện tại).

### B. Khoá học và tài liệu

- Tạo khoá học: tên, mô tả, ngôn ngữ bài học.
- Tải tài liệu vào khoá (PDF, ảnh, …). Trích văn bản ngay trên máy. AI sinh unit/bài.
- Danh sách tài liệu của khoá, trạng thái xử lý.
- Tệp gốc lưu trên máy: quản lý dung lượng, gắn lại tệp, mở tài liệu nguồn đúng trang.
- Chia sẻ khoá: link, mời bạn, thành viên. Người được chia sẻ có thể gỡ khoá khỏi danh sách.
- Ẩn/hiện, xoá khoá. Báo cáo vi phạm khoá.

### C. Học (lộ trình)

- Lộ trình theo unit → bài (zigzag), có mascot. Bí kíp (guidebook) của unit. Sinh unit tiếp.
- Đổi khoá đang học.
- Bài học: đọc theo bước, trích dẫn `[n]` → nguồn, đọc to (TTS).
- Sửa và xoá bài học (chủ khoá).
- Luyện tập bài: các dạng câu hỏi, chấm, giải thích, nguồn, màn tổng kết có mascot.
- Pomodoro (học tập trung).
- Chế độ offline.

### D. Ôn tập

- Câu hỏi đến hạn (SRS theo câu).
- Lỗi sai: luyện lại từng câu sai.
- Bài cần ôn (bài "nứt", độ thành thạo thấp).

### E. Thẻ ghi nhớ

- Bộ thẻ tự tạo: tạo bộ, thêm/sửa/xoá thẻ, đổi tên, xoá bộ.
- Ôn thẻ đến hạn (lật thẻ, SRS).
- Sinh thẻ bằng AI từ tài liệu/bài → thẻ nháp → duyệt → đưa vào bộ.

### F. Động lực và xã hội

- Streak, băng giữ streak, mục tiêu phút/ngày, nhắc ôn.
- Bạn học: mã mời, lời mời, chặn, bảng xếp hạng XP tuần.
- Thông báo (chuông).

### G. Cài đặt và pháp lý

- Cài đặt: dung lượng, đổi mật khẩu, xoá tài khoản, điều khoản, quyền riêng tư.
- Báo cáo người dùng/khoá.

### H. Quản trị (chỉ ADMIN)

- Số liệu và chi phí LLM 7 ngày, AI job (xem, chạy lại), báo cáo vi phạm, danh mục người dùng/khoá/gói.

## 2. Màn hình hiện có và chỗ vào

| Màn                                              | Vào từ đâu                                                       |
| ------------------------------------------------ | ---------------------------------------------------------------- |
| Tab Học (`(tabs)/index`)                         | Mặc định khi mở app                                              |
| Tab Ôn tập (`practice`)                          | Thanh tab                                                        |
| Tab Tạo (`create`)                               | Thanh tab → mở bảng: Khoá từ tài liệu / Bộ thẻ mới / Sinh thẻ AI |
| Tab Thẻ (`decks`)                                | Thanh tab                                                        |
| Tab Tôi (`progress`)                             | Thanh tab                                                        |
| Danh sách khoá (`courses`)                       | Ẩn khỏi tab. Vào qua bảng đổi khoá → "Tất cả khoá học"           |
| Chi tiết khoá (`course/[id]`)                    | Danh sách khoá. Tab Tôi → "Theo khoá học"                        |
| Tạo khoá (`course/new`)                          | Tab Tạo. Danh sách khoá                                          |
| Bài học, luyện tập, sửa bài                      | Nút trên lộ trình                                                |
| Nguồn (`source-viewer`)                          | Chip `[n]` trong bài                                             |
| Lỗi sai, câu đến hạn, ôn thẻ                     | Tab Ôn tập                                                       |
| Bộ thẻ, sinh thẻ AI, thẻ nháp                    | Tab Thẻ, tab Tạo                                                 |
| Pomodoro                                         | Trong bài học. Tab Tôi                                           |
| Bạn học, bảng giá, thông báo                     | Tab Tôi. Chuông trên đầu tab Học                                 |
| Cài đặt, dung lượng, đổi mật khẩu, xoá tài khoản | Tab Tôi → Cài đặt                                                |
| Quản trị                                         | Tab Tôi, chỉ hiện với ADMIN                                      |
| Báo cáo                                          | Chi tiết khoá, bạn học                                           |
| Mở link chia sẻ (`share/[token]`)                | Deep link                                                        |

## 3. Luồng chính hiện tại và chỗ gãy

1. **Người mới → khoá đầu tiên.**
   Đăng ký → xác minh email → tab Học. Chưa có khoá nên hiện màn Hôm nay cũ. → Tab Tạo → "Khoá học từ tài liệu" → form tên/mô tả/ngôn ngữ → chi tiết khoá → **phải tự mở mục "Tài liệu" đang thu gọn** để tải tệp → chờ AI → quay lại tab Học.
   - Gãy: người dùng phải tạo khoá trước, tài liệu sau, trong khi thứ họ có trong tay là tài liệu. Bước tải tệp bị giấu.

2. **Thêm tài liệu vào khoá đang học.**
   Tab Học → tên khoá ▾ → "Tất cả khoá học" → chọn khoá → mở "Tài liệu" → tải lên.
   - Gãy: 5 bước, không có lối tắt từ lộ trình.

3. **Học tiếp.** Tab Học → bấm bài kế tiếp → đọc → luyện → tổng kết. Luồng này ổn.

4. **Ôn.** Tab Ôn tập có 3–4 lối (lỗi sai, câu đến hạn, thẻ, bài cần ôn).
   - Gãy: người dùng phải tự chọn ôn cái gì. Không có một nút "Ôn ngay" gộp sẵn.

5. **Thẻ.** Tab Thẻ mở ra là form tạo bộ thẻ, trước cả danh sách bộ thẻ.
   - Gãy: việc hiếm làm chiếm chỗ của việc hay làm. Sinh thẻ AI và thẻ nháp nằm rải rác ở 2 tab.

6. **Quản lý khoá.** Chi tiết khoá bày ra cùng cấp: lộ trình, tài liệu, chia sẻ, gỡ, ẩn, báo cáo, xoá.
   - Gãy: không có thứ bậc, hành động nguy hiểm nằm cạnh hành động thường.

7. **Hai nơi cùng là "trang khoá".** Lộ trình ở tab Học và chi tiết khoá ở `course/[id]` trùng vai.
   - Gãy: người dùng không biết sửa/thêm vào khoá ở đâu.

## 4. Quyết định

- 2026-12-15: **bỏ Pomodoro và bạn học** (gồm cả bảng xếp hạng) khỏi app mobile.
- 2026-12-15: tham khảo **bố cục** Duolingo (thanh chỉ số, banner unit, lộ trình, thanh tab). Không dùng nhận diện của họ; giữ màu primary của web và mascot riêng. Không XP/tim/rương.
- 2026-12-15: thanh tab **4 mục: Học · Ôn · Thẻ · Tôi**. Bỏ tab Tạo và màn danh sách khoá ẩn.

## 5. Câu hỏi mở trước khi vẽ luồng mới

- Tạo khoá có nên bắt đầu bằng "chọn tài liệu" thay vì form tên?
- Gộp tab Học và chi tiết khoá thành một màn khoá duy nhất?
- Tab Tạo có còn cần không, khi "thêm tài liệu" đã nằm trong khoá?
