# Mobile: thiết kế lại tab, luồng và màn hình

Ngày: 2026-12-21. Nguồn: đọc code `apps/mobile/src` (chưa chạy app). Thay cho `2026-12-21-mobile-course-tabs-design.md`.

## 0. Vấn đề và nguyên tắc

Người làm app vẫn khó dùng app của mình: không tìm được khoá và tài liệu, mỗi màn nhồi nhiều việc.

Nguyên tắc:

1. Mỗi tab trả lời một câu hỏi. Mỗi màn có một nút chính.
2. Danh sách chỉ để xem và chọn. Chạm một mục mới hiện thao tác của mục đó.
3. Việc hiếm (sửa, ẩn, xoá, đổi tên) nằm trong menu `⋯`. Việc phá huỷ luôn xác nhận.
4. Một việc có một chỗ ở chính. Chỗ khác chỉ là lối tắt.

## 1. Toàn bộ tính năng người dùng làm được

### A. Vào app

A1 đăng ký · A2 xác minh email bằng mã, gửi lại mã, quay lại khi sai email · A3 đăng nhập · A4 quên mật khẩu, đặt lại bằng mã hoặc link · A5 đăng xuất (hỏi nếu còn thao tác chưa gửi) · A6 đăng xuất mọi thiết bị · A7 mất máy chủ: thử lại, chế độ Testing và thoát Testing (bản dev) · A8 báo có bản cập nhật · A9 mở link sâu trước khi đăng nhập, vào xong thì đi tiếp

### B. Khoá học

B1 xem mọi khoá · B2 đổi khoá đang học · B3 tạo khoá từ tài liệu, đặt tên · B4 xem tiến độ, số tài liệu của khoá · B5 "Học khoá này" · B6 ẩn khoá, hiện lại · B7 xoá khoá · B8 rời khoá được chia sẻ · B9 báo cáo khoá vi phạm · B10 đánh giá bài AI vừa sinh

### C. Tài liệu

C1 thêm từ tệp/Drive, thư viện ảnh, máy ảnh (OCR) · C2 xem và sửa chữ đã trích trước khi gửi, đổi tên, huỷ · C3 xem danh sách và trạng thái trích xuất, lỗi · C4 xoá tài liệu · C5 gắn lại tệp gốc đã mất · C6 xem dung lượng, xoá bản gốc trên máy · C7 sinh bài học, chọn độ khó, xem tiến trình, hết hạn mức

### D. Học

D1 lộ trình theo chương và bài · D2 xem tóm tắt chương · D3 sinh chương tiếp · D4 đọc bài theo bước, nhớ vị trí · D5 mục lục bước · D6 đọc to · D7 câu hỏi nhanh giữa bài · D8 chạm trích dẫn `[n]` · D9 xem khối nguồn, mở tài liệu gốc đúng trang · D10 cảnh báo bài bám nguồn kém · D11 sang bài trước/sau · D12 sửa bài · D13 xoá bài · D14 đổi thứ tự bài · D15 chạm linh vật

### E. Luyện tập

E1 chấm từng câu, chuỗi đúng · E2 làm kiểu kiểm tra rồi nộp · E3 bảy dạng câu: chọn một, chọn nhiều, đúng/sai, điền chữ, nối cặp, sắp thứ tự, ghép câu · E4 chọn giữa nhiều bài tập của một bài · E5 xem điểm, giải thích từng câu · E6 làm lại, bài tập tiếp, bài học tiếp · E7 lưu để nộp khi có mạng · E8 đánh giá bài và bài tập

### F. Ôn

F1 "Ôn ngay" gộp lỗi sai, câu đến hạn, thẻ · F2 luyện lỗi sai · F3 ôn câu đến hạn, chấm mức nhớ · F4 ôn thẻ: lật, vuốt, nghe, nói đáp án · F5 học lại bài đang yếu

### G. Thẻ

G1 xem bộ thẻ · G2 tạo, đổi tên, xoá bộ · G3 gắn bộ với khoá · G4 thêm, sửa, xoá, chuyển thẻ · G5 sinh thẻ AI từ bài hoặc tài liệu, chọn số lượng, dừng · G6 duyệt thẻ nháp: sửa, bỏ, chọn, đưa vào bộ cũ hoặc mới · G7 đánh giá thẻ AI

### H. Chia sẻ

H1 bật, gửi, đổi, tắt link · H2 phát qua Bluetooth · H3 ghi thẻ NFC · H4 xem và gỡ người học · H5 nhận qua link, Bluetooth, NFC

### I. Tiến độ và động lực

I1 chuỗi ngày, ngày nghỉ, giải thích · I2 mục tiêu phút mỗi ngày · I3 biểu đồ tuần · I4 tiến độ theo khoá · I5 lịch sử làm bài, mở lại bài · I6 nhắc học · I7 thông báo, đánh dấu đã đọc, thông báo đẩy

### J. Tài khoản và cài đặt

J1 đổi tên hiển thị · J2 đổi mật khẩu · J3 xoá tài khoản · J4 giao diện sáng/tối · J5 gói hiện tại, hạn mức, huỷ gói, xem các gói · J6 điều khoản, quyền riêng tư, phiên bản · J7 dùng khi mất mạng

### K. Quản trị (chỉ ADMIN)

K1 số liệu và chi phí LLM · K2 AI job: lọc, chi tiết, chạy lại, lịch sử thao tác · K3 báo cáo vi phạm: gỡ khoá, khoá tài khoản, bỏ qua · K4 tìm người dùng, khoá, gói

## 2. Luồng người dùng

| #   | Chuỗi                      | Đường đi mới                                                                           |
| --- | -------------------------- | -------------------------------------------------------------------------------------- |
| 1   | Người mới đến bài đầu tiên | Đăng ký → nhập mã → Học (trống) → Chọn tài liệu → xem lại chữ → Gửi → Sinh bài → bài 1 |
| 2   | Học hằng ngày              | Mở app → Học → bài kế tiếp → đọc → Luyện → kết quả → Bài tiếp                          |
| 3   | Ôn hằng ngày               | Thông báo hoặc tab Ôn → Ôn ngay → lỗi sai → câu → thẻ → xong                           |
| 4   | Thêm tài liệu              | Khoá → chọn khoá → Tài liệu → Thêm → chọn nguồn → xem lại → Gửi → Sinh bài             |
| 5   | Sửa nội dung               | Khoá → chọn khoá → Bài học → mở bài → ⋯ → Sửa                                          |
| 6   | Dọn khoá                   | Khoá → chọn khoá → ⋯ → Ẩn hoặc Xoá → xác nhận                                          |
| 7   | Làm thẻ bằng AI            | Bài học hoặc tài liệu → ⋯ → Tạo thẻ → đợi → Duyệt → bộ thẻ                             |
| 8   | Làm thẻ tay                | Thẻ → + → tên bộ → + thẻ → Ôn bộ này                                                   |
| 9   | Chia sẻ                    | Khoá → chọn khoá → Chia sẻ → Bật link → Gửi                                            |
| 10  | Nhận khoá                  | Mở link, hoặc Khoá → Nhận → khoá vào danh sách → Học khoá này                          |
| 11  | Xem tiến bộ                | Tiến độ → chuỗi, mục tiêu, khoá, lịch sử                                               |
| 12  | Tài khoản                  | Tôi → mục cần → màn con                                                                |

## 3. Thanh tab

**Đề xuất: 6 tab, có nhãn chữ.**

| Tab     | Câu hỏi nó trả lời          | Nút chính       |
| ------- | --------------------------- | --------------- |
| Học     | Hôm nay học bài nào?        | Bài kế tiếp     |
| Khoá    | Tôi có khoá và tài liệu gì? | Tạo khoá        |
| Ôn      | Cần ôn gì?                  | Ôn ngay         |
| Thẻ     | Bộ thẻ của tôi?             | Thêm            |
| Tiến độ | Tôi học thế nào?            | (chỉ xem)       |
| Tôi     | Tài khoản và cài đặt?       | (danh sách mục) |

Cách đã cân nhắc:

- **6 tab (đề xuất).** Mọi thứ cách một chạm, giống Duolingo. Đổi lại: vượt khuyến nghị tối đa 5 của iOS và Material; trên máy rộng 360dp mỗi ô còn 60dp, vẫn đủ chạm nhưng nhãn phải ngắn và cần thử với cỡ chữ lớn.
- **5 tab, "Tôi" là avatar ở tab Học.** Đúng khuyến nghị, nhưng cài đặt và thông báo tiếp tục bị giấu.
- **Thêm tab "Tài liệu" riêng.** Không chọn: API hiện chỉ trả tài liệu theo từng khoá, và tách tài liệu khỏi khoá làm người dùng phải nhớ hai chỗ.

## 4. Từng màn

### 4.1 Học

```
[Tên khoá ▾]        🔥5   🔔
┌ Chương 2 · Bài 3/6      📖 ┐
└────────────────────────────┘
          lộ trình
```

- Bỏ avatar (đã có tab Tôi).
- Bảng `▾` chỉ để đổi khoá, thêm một nút "Thêm tài liệu". Bỏ bánh răng, tạo khoá, nhận chia sẻ (chuyển sang tab Khoá).

### 4.2 Khoá

```
Khoá học                [Nhận] [+]
[bìa] Sinh học 12
      4/12 bài · 3 tài liệu   Đang học
[bìa] IELTS Reading
      0/8 bài · 1 tài liệu
```

Khoá đã ẩn: nhóm thu gọn cuối danh sách (cần kiểm API có trả khoá ẩn không; nếu không thì bỏ).

### 4.3 Màn khoá

```
‹  Sinh học 12                    ⋯
4/12 bài ▓▓▓░░░░░   [Học khoá này]
[ Bài học ][ Tài liệu ][ Chia sẻ ]
```

- **Bài học:** danh sách bài. Đổi thứ tự qua `⋯ → Sắp xếp`, bình thường không hiện mũi tên.
- **Tài liệu:** nút "Thêm tài liệu"; mỗi dòng gồm tên và trạng thái. Chạm dòng mở bảng: Tạo thẻ, Gắn lại tệp, Xoá. Thẻ "Sinh bài học" nằm dưới danh sách.
- **Chia sẻ:** nút "Gửi link" là chính; Bluetooth, NFC, đổi/tắt link nằm trong "Cách khác"; dưới là người học.
- `⋯`: Sắp xếp bài, Ẩn/Hiện, Xoá. Người được chia sẻ: Rời khoá, Báo cáo; không có thanh 3 mục.
- Bỏ ảnh bìa lớn, ô "Ngôn ngữ", mục "Vùng nguy hiểm".

### 4.4 Bài học

```
‹  Bài 3/12              🔊   ⋯
▓▓▓▓░░░░░░
   nội dung một bước
[←]   [        Tiếp  →        ]
```

- Header từ 4 icon còn 2. `⋯`: Mục lục, Tạo thẻ, Bài trước, Bài sau, Sửa, Xoá.
- Bỏ mũi tên `>` cạnh nút "Tiếp" (dễ bấm nhầm sang bài khác).
- Bước cuối: "Luyện tập ngay", rồi nguồn.

### 4.5 Luyện tập và kết quả

- Mặc định chấm từng câu. "Làm kiểu kiểm tra" chuyển vào `⋯`.
- Kết quả: điểm và linh vật trên cùng; câu sai tiếp theo; thẻ đánh giá xuống cuối (hiện đang đứng trên điểm số).
- Một nút chính: đạt thì "Bài tiếp", chưa đạt thì "Làm lại".

### 4.6 Ôn

Giữ như hiện tại: "Ôn ngay" và "Chọn riêng". Đây là chỗ ở chính của mọi việc ôn.

### 4.7 Thẻ và bộ thẻ

- Tab Thẻ: giữ như hiện tại (thẻ nháp, danh sách, `+`).
- Màn bộ thẻ:

```
‹  Từ vựng chương 1           ⋯
24 thẻ · 6 đến hạn    [Ôn bộ này]
mặt trước / mặt sau
mặt trước / mặt sau
                       [+ Thêm thẻ]
```

- Bỏ form thêm thẻ luôn mở. Chạm thẻ mở bảng Sửa, Chuyển bộ, Xoá. `⋯`: Đổi tên, Gắn khoá, Xoá bộ.
- Sinh thẻ AI: ba bước (chọn khoá → chọn bài/tài liệu → số lượng). Mở từ bài hoặc tài liệu thì điền sẵn nguồn.

### 4.8 Tiến độ

Chuỗi → mục tiêu → biểu đồ tuần → theo khoá → 5 lượt gần nhất và "Xem tất cả" (màn lịch sử mới).

### 4.9 Tôi

```
[avatar] Tên · email
Thông báo                (2)  ›
Tài khoản và bảo mật          ›
Nhắc học                     ◯
Giao diện                     ›
Dung lượng                    ›
Gói dịch vụ · Free            ›
Điều khoản và quyền riêng tư  ›
Quản trị (ADMIN)              ›
Đăng xuất
```

- Gộp màn Hồ sơ (`/me`) và Cài đặt (`/settings`) thành tab này.
- "Tài khoản và bảo mật": đổi tên, đổi mật khẩu, đăng xuất mọi thiết bị, xoá tài khoản.

## 5. Đối chiếu route

| Route                                                                                             | Số phận                               |
| ------------------------------------------------------------------------------------------------- | ------------------------------------- |
| `(auth)/login`, `register`, `forgot-password`, `reset-password`, `verify-email`                   | Giữ                                   |
| `(tabs)/index`                                                                                    | Sửa header (4.1)                      |
| `(tabs)/courses`                                                                                  | Hiện lại thành tab Khoá               |
| `(tabs)/practice`, `(tabs)/decks`                                                                 | Giữ                                   |
| `(tabs)/progress`                                                                                 | Thêm "Xem tất cả"                     |
| Tab Tôi                                                                                           | Mới, nhận nội dung `me` và `settings` |
| `me`, `settings`                                                                                  | Chuyển hướng sang tab Tôi             |
| `course/new`, `course/[courseId]/index`                                                           | Giữ / làm lại (4.3)                   |
| `lesson/[lessonId]/index`, `practice`, `edit`                                                     | Gọn lại (4.4, 4.5) / giữ              |
| `source-viewer`, `review`, `mistakes`, `deck-review`                                              | Giữ                                   |
| `deck/[deckId]`, `flashcards-generate`, `flashcards-drafts`                                       | Làm lại / sửa / giữ                   |
| `share/[token]`, `share/nearby`                                                                   | Giữ                                   |
| `notifications`, `storage`, `pricing`, `report`, `settings-password`, `delete-account`            | Giữ                                   |
| `admin/index`, `admin/ai-jobs/index`, `admin/ai-jobs/[jobId]`, `admin/directory`, `admin/reports` | Giữ, vào từ tab Tôi                   |
| `+not-found`, `+native-intent`, `_layout`                                                         | Giữ, `(tabs)/_layout` thêm tab        |

## 6. Lỗi thấy khi đọc code

1. Nộp bài khi mất mạng báo "xem điểm ở tab Tôi", tab này chưa tồn tại (`exercise-session.tsx`).
2. Chia sẻ gần bảo người nhận "mở tab Khoá học", tab đang ẩn (`nearby-share.tsx`).
3. Cuối bài học ghi "N thẻ đến hạn" nhưng đếm và mở **câu hỏi** đến hạn (`review-entry.tsx`).
4. `document-upload.tsx` và `course-card.tsx` không còn nơi nào dùng.

Lỗi 1 và 2 tự hết khi có đủ tab.

## 7. Thứ tự làm

1. Tab Khoá và tab Tôi (hết "không tìm thấy").
2. Màn khoá 3 mục.
3. Bài học, luyện tập, bộ thẻ gọn lại.
4. Lối tắt tạo thẻ, màn lịch sử, sửa mục 6.

Mỗi đợt chạy được độc lập. Mỗi đợt cập nhật test liên quan và chụp ảnh các màn đã đổi. Không đổi API.
