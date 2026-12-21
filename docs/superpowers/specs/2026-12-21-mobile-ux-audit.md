# Rà soát UX/UI mobile (2026-12-21)

Nhánh `feat/mobile-ux-redesign`, chạy trên máy ảo Android 390dp, thêm một lượt 360dp với cỡ chữ 1.3.
Đối chiếu với các góp ý bạn đã đưa khi làm Nếp và với skill ui-ux-pro-max (phần quy tắc có sẵn, không tra thêm dữ liệu).

## 1. Cần sửa (lỗi thật)

| #   | Màn                                         | Thấy gì                                                                   | Sửa thế nào                                                             |
| --- | ------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| S1  | Thanh tab, 360dp + chữ lớn                  | "Tiến độ" bị cắt thành "Tiến …"                                           | Nhãn tab không phóng theo cỡ chữ hệ thống (`maxFontSizeMultiplier={1}`) |
| S2  | Bộ thẻ                                      | "Thêm thẻ" nằm sau toàn bộ thẻ, phải cuộn nhiều màn mới tới               | Đưa nút + lên header                                                    |
| S3  | Ôn                                          | Huy hiệu tab ghi 9, trong màn ghi "cần ôn 45 mục"                         | Một con số duy nhất cho cả hai                                          |
| S4  | Màn khoá                                    | Tên khoá chỉ còn trên header và bị cắt, không đọc được đầy đủ ở đâu       | Hiện tên đầy đủ trên đầu nội dung                                       |
| S5  | Học và màn bài                              | Banner ghi "Bài 3/17" (trong chương), header bài ghi "Bài 3/31" (cả khoá) | Ghi rõ "trong chương" hoặc dùng một cách đếm                            |
| S6  | Bìa khoá                                    | Chữ cái bìa là "0" vì tên bắt đầu bằng "09 -"                             | Lấy chữ cái đầu tiên, bỏ qua số                                         |
| S7  | Đổi cấu hình máy (mật độ, cỡ chữ, sáng/tối) | Console Error `Access to closed resource` từ SQLite                       | Gỡ lỗi riêng phần kho offline, chưa tìm nguyên nhân                     |
| S8  | Bảng đổi khoá                               | Nút "Thêm tài liệu vào <tên khoá dài>" chiếm 3 dòng                       | Nhãn "Thêm tài liệu"                                                    |
| S9  | Sinh thẻ bằng AI                            | Chỉ có một chip khoá bị cắt ngang, phần còn lại trống                     | Một khoá thì chọn sẵn; nhiều khoá thì danh sách dọc                     |
| S10 | Thông báo                                   | Nhiều dòng giống hệt "Khoá học AI tạo đã sẵn sàng."                       | Kèm tên khoá; gộp dòng trùng. Có thể cần đổi API                        |

## 2. Cần bỏ

- Tiêu đề lớn ở các tab (Khoá học, Ôn tập, Thẻ, Tiến độ, Tôi). Nhãn tab đã nói đủ. Đây là điều bạn đã yêu cầu ở Nếp ("Bỏ tiêu đề tab").
- Dòng "Bộ thẻ của bạn" ngay dưới "Thẻ".
- Nút "Tạo khoá từ tài liệu" dưới danh sách khoá, trùng với nút + trên header.
- Mục "Gói dịch vụ" và màn Bảng giá: chỉ có gói Free, còn kèm chữ "Chế độ demo".
- Thẻ "Ôn hôm nay" ở cuối bài học: nó tạo nút chính thứ hai, cạnh tranh với "Luyện tập ngay".
- "Theo khoá học" ở tab Tiến độ: trùng với tab Khoá.
- Câu giải thích thừa: "Chạm vào một lần làm bài để mở lại bài học đó", "Những đoạn tài liệu gốc mà bài học này được soạn từ đó", đoạn mô tả ở Giao diện, hai đoạn mô tả dài ở Chia sẻ.

## 3. Cần làm lại

1. **Màn bộ thẻ.** Mỗi thẻ đang hiện hết mặt sau nên thành một bức tường chữ. Làm lại: mặt trước và một dòng mặt sau, nút "Ôn bộ này" và + luôn thấy.
2. **Lộ trình ở tab Học.** Các nút tròn không có tên, không biết bài nào là bài nào. Đây đúng là phàn nàn "khó tìm" ban đầu. Ghi tên bài cạnh ít nhất nút hiện tại và các nút đã học.
3. **Tab Ôn.** Giữ một nút "Ôn ngay", ba loại ôn thành ba hàng gọn, "Bài cần ôn lại" thành danh sách thay cho các nút viền to xuống 2 dòng.
4. **Menu ⋯.** Bảng của bài học là 6 nút viền to chồng nhau. Đổi thành hàng icon + chữ như tab Tôi. "Bài trước" và "Bài sau" chuyển ra cuối bài.
5. **Tab Tôi.** Thẻ tên ở đầu không bấm được, còn avatar nằm ở màn con. Đưa avatar lên tab Tôi, bấm thẻ để vào Tài khoản, bỏ hàng "Tài khoản và bảo mật".

## 4. Cần tinh gọn

- Giao diện (Tự động/Sáng/Tối): đặt thẳng ở tab Tôi, không cần màn riêng.
- Mục tiêu mỗi ngày: thu thành một hàng "Mục tiêu: 5 phút", bấm mới hiện bốn lựa chọn.
- Màn thêm tài liệu: đang có hai tiêu đề ("Tài liệu" và "Bắt đầu từ tài liệu"), giữ một.
- Lịch sử làm bài: tên khoá lặp ở mọi dòng và che mất tên bài tập. Bỏ tên khoá khi chỉ có một khoá.
- Màn làm bài: dải đáy chứa linh vật chiếm nhiều chỗ khi chưa trả lời.

## 5. Giữ

Sáu tab có nhãn luôn hiện, thanh tab nền sáng, chế độ tối (tương phản nhìn bằng mắt ổn, chưa đo), màn khoá chia Bài học / Tài liệu / Chia sẻ, thao tác xoá nằm trong ⋯.

## 6. Icon phải tự nói được chức năng

Tiêu chí: nhìn icon là hiểu nút làm gì. Không đạt thì đổi icon hoặc thêm chữ.

| Chỗ               | Icon đang dùng        | Vì sao khó hiểu                              | Sửa                                                   |
| ----------------- | --------------------- | -------------------------------------------- | ----------------------------------------------------- |
| Header tab Khoá   | hai người             | Đọc là "bạn bè", thực ra là "Nhận chia sẻ"   | Nút có chữ "Nhận chia sẻ"                             |
| Tab Thẻ           | ba gạch ngang         | Trông như menu                               | Icon chồng thẻ (`layers`, đã dùng ở danh sách bộ thẻ) |
| Lộ trình tab Học  | tia sét, ngôi sao, số | Không biết là bài gì, bấm vào ra gì          | Ghi tên bài cạnh nút                                  |
| Đáy màn bài học   | mũi tên trái          | Dễ nhầm với nút quay lại trên header         | Nút có chữ "Bước trước"                               |
| Lịch sử làm bài   | mũi tên vòng          | Trông như nút làm lại, thực ra là "chưa đạt" | Chữ "Chưa đạt" hoặc icon trạng thái khác              |
| "Nhận từ thẻ NFC" | mắt xích              | Không liên quan NFC                          | Bỏ icon                                               |
| "Đổi mật khẩu"    | hình người            | Không liên quan mật khẩu                     | Bỏ icon                                               |

Giữ icon không chữ cho: quay lại, đóng, +, ⋯, chuông, loa, micro, mũi tên lên xuống.

## Chưa kiểm

iOS, bàn phím che ô nhập, offline, trình đọc màn hình, đăng nhập và đăng ký, Quản trị, màn kết quả bài tập.

## 7. Câu chữ thừa (quét mã nguồn, đã sửa)

Tiêu chí: màn hình tự nói được việc phải làm, không viết hướng dẫn sử dụng. Điều người dùng cần biết trước một
thao tác thì đặt trong popup xác nhận. Không tính Quản trị và trang Điều khoản.

### 7.1 Bỏ hẳn

| Chỗ                | Câu                                                                                                 |
| ------------------ | --------------------------------------------------------------------------------------------------- |
| Đăng nhập          | "Đăng nhập để tiếp tục các khoá học và bài tập của bạn."                                            |
| Đăng ký            | "Miễn phí. Tải tài liệu của bạn lên, AI dựng lộ trình…"                                             |
| Quên mật khẩu      | "Nhập email bạn đã dùng để đăng ký, chúng tôi sẽ gửi mã…" (ô Email đã đủ)                           |
| Ôn (đã xong)       | "Câu hỏi và thẻ sẽ quay lại đúng lúc cần ôn. Học thêm bài mới nhé."                                 |
| Ôn, Lỗi sai        | "— trả lời đúng 2 lần liên tiếp là xong" (giữ "8 câu làm sai")                                      |
| Ôn thẻ, ôn đến hạn | "Vuốt phải: Thuộc · Vuốt trái: Chưa thuộc" (dấu Thuộc / Chưa thuộc đã hiện khi kéo, hai nút vẫn có) |
| Ôn đến hạn, xong   | "Thẻ tiếp theo sẽ tới đúng lúc."                                                                    |
| Đọc đáp án         | "Nói đáp án để kiểm tra trước khi lật thẻ" (nút micro thêm chữ "Nói đáp án")                        |
| Thêm tài liệu      | "AI sẽ chia tài liệu thành bài học ngắn và câu hỏi. Chữ được đọc ngay trên máy…"                    |
| Lịch sử, Tiến độ   | "Làm bài tập ở cuối mỗi bài học, kết quả sẽ hiện ở đây."                                            |
| Thông báo trống    | "Khi có khoá học được chia sẻ, AI tạo xong…"                                                        |
| Dung lượng trống   | "Tệp nhập từ điện thoại này sẽ được giữ ở đây."                                                     |
| Nhận chia sẻ       | "Đặt hai máy gần nhau. Máy chủ khoá học bấm…" (dòng "Đang dò…" đã đủ)                               |
| Đang chia sẻ gần   | "Máy ở gần mở tab Khoá, bấm Nhận chia sẻ. Giữ màn hình này…"                                        |
| Bộ thẻ trống       | "Thẻ giúp nhớ thuật ngữ…", "Thêm thẻ để bắt đầu ôn." (nút đã nói)                                   |

### 7.2 Chuyển vào popup xác nhận

| Chỗ              | Câu đang nằm trên màn                           | Popup khi bấm                                                  |
| ---------------- | ----------------------------------------------- | -------------------------------------------------------------- |
| Chia sẻ          | "Tạo link mới thì link cũ hết hiệu lực."        | "Tạo link mới"                                                 |
| Xoá tài khoản    | Đoạn cảnh báo dài (popup đã có)                 | bỏ đoạn trên màn                                               |
| Đặt lại mật khẩu | "…mọi thiết bị đang đăng nhập sẽ bị đăng xuất." | bỏ; màn thành công báo một câu ngắn                            |
| Nhắc học         | "Thông báo lúc … Cần cho phép thông báo…"       | công tắc; xin quyền bằng hộp thoại hệ thống, ghi giờ cạnh nhãn |
| Chuỗi ngày học   | Hai đoạn luật chuỗi và ngày nghỉ                | giữ trong bảng mở khi bấm, rút còn hai dòng                    |

### 7.3 Rút ngắn

| Chỗ                   | Hiện tại                                                       | Còn                                       |
| --------------------- | -------------------------------------------------------------- | ----------------------------------------- |
| Khoá được chia sẻ     | "Được chia sẻ bởi X. Bạn chỉ học, không sửa được khoá này."    | "Của X"                                   |
| Khoá đã gỡ            | "Bạn đã gỡ khoá này khỏi danh sách. Người được chia sẻ…"       | "Đã ẩn" + nút "Hiện lại"                  |
| Khoá chưa có bài      | 'Vào mục Tài liệu: tải tài liệu lên, rồi chạm "Sinh bài học".' | nút "Thêm tài liệu" mở đúng mục           |
| Sinh bài học          | "Cần ít nhất một tài liệu đã trích xuất xong…"                 | nút mờ, kèm "Chưa có tài liệu"            |
| Sinh một phần lỗi     | ba câu giải thích                                              | "Còn N phần chưa sinh được"               |
| Luyện tập offline     | "Chấm từng câu cần mạng. Bạn vẫn làm được kiểu kiểm tra…"      | "Đang mất mạng" + nút "Làm kiểu kiểm tra" |
| Lệch nguồn            | đoạn ba dòng                                                   | "Có thể lệch tài liệu" + nút "Xem nguồn"  |
| Trống ở tab Học, Khoá | hai câu quảng bá AI                                            | chỉ tiêu đề và nút                        |
| Cuối bài tập          | "Cần đạt X điểm để qua bài. Xem lại các câu sai bên dưới."     | "Cần X điểm để qua"                       |

### 7.4 Giữ

Thông báo lỗi và cách khắc phục, popup xác nhận xoá, trạng thái đang tải (chỉ trình đọc màn hình đọc), câu đồng ý
điều khoản ở Đăng ký, câu báo mã đã gửi tới email nào và hết hạn khi nào, dòng cảnh báo tệp gốc không còn trên máy.
