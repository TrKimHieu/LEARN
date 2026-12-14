# G6: Làm lại toàn bộ giao diện mobile

## Mục đích

Dùng hết các API G1–G5 (lộ trình chương → bài, độ thành thạo, kho lỗi sai, dạng câu mới, chuỗi ngày học kèm freeze, prefs) trong một giao diện mobile thống nhất, theo kiểu học từng bước của Duolingo. Màn chính là lộ trình của khoá đang học, không còn là danh sách khoá.

Mobile làm trước, web theo sau.

## Mục tiêu

- Người học mở app là thấy ngay lộ trình của khoá đang học. Họ biết bài nào đã thuộc, bài nào mờ, bài nào nứt và bài kế tiếp là bài nào, rồi bấm vào là học.
- Làm bài liền mạch: một câu mỗi màn, có nút "Kiểm tra" và phản hồi ngay, kèm trích nguồn và mascot phản ứng theo đúng/sai.
- Có một chỗ duy nhất để ôn: lỗi sai và thẻ đến hạn.
- Chuỗi ngày học và freeze luôn hiện ở đầu màn chính.

## Ngoài phạm vi

- Web. Sẽ làm sau, theo cùng hệ thiết kế.
- API mới. Chỉ dùng các API đã có từ G1–G5. Thiếu dữ liệu thì ghi lại để làm sau, không tự thêm endpoint.
- Các tính năng P1 chưa có backend: tim, rương, nhiệm vụ, AI Tutor, "Ôn hôm nay" hợp nhất. Mockup có chip ❤ ở màn làm bài, nhưng chip này **không** làm trong G6.

## Những điều không được xảy ra

- Không được mất tính năng đang có: nhập tài liệu, bộ thẻ, chia sẻ, bạn bè, thông báo, cài đặt, admin, TTS/STT, xem nguồn, offline. Mỗi tính năng phải còn đường vào.
- Không được vỡ chế độ tối, và không được giảm khả năng truy cập (nhãn cho trình đọc màn hình, vùng chạm tối thiểu 44pt, tương phản chữ).
- Không đổi URL deep link đang dùng cho push và chia sẻ (`src/lib/routes.ts`). Nếu buộc phải đổi thì giữ đường dẫn cũ và chuyển hướng sang đường dẫn mới.

## Các hướng đã cân nhắc

| Hướng                            | Nội dung                                                        | Đánh đổi                                                       |
| -------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------- |
| A. Giữ khung, thêm màn mới       | Giữ 5 tab và giao diện cũ, chỉ thêm màn lộ trình và màn lỗi sai | Nhanh, rủi ro thấp, nhưng giao diện không đồng bộ              |
| **B. Làm lại toàn bộ (đã chọn)** | Thiết kế lại theme, tab và mọi màn                              | Đồng bộ, đúng tinh thần Duolingo, nhưng nhiều việc gấp mấy lần |

Người dùng chọn B. Về hình ảnh, người dùng xem 3 hướng (sáng tươi, sổ tay giấy, tối tập trung) rồi chọn **bộ màu website và giữ một phần style của website**. Mockup v2 thể hiện hướng này: màn lộ trình sáng, màn làm bài nối cặp, màn lộ trình tối.

## Hệ thiết kế

**Giữ nguyên từ website:**

- Bảng màu `light` và `dark` trong `apps/mobile/src/theme/tokens.ts`: nền giấy `#faf8f5`, xanh `primary #2f66e8` có gờ `primaryEdge`, `brandSoft`, mực `fg`/`accent`, và các màu trung tính (`panel`, `line`, `track`).
- **Ít màu như web, không đa màu kiểu Duolingo** (yêu cầu của người dùng). Chỉ dùng xanh `primary` (và các sắc độ `brandSoft`, `primaryEdge`) cùng màu trung tính.
  - `ok` / `bad` chỉ dùng để báo đúng/sai sau khi kiểm tra.
  - `amber`, `cover[]` nhiều màu và gradient không dùng trên màn mới.
  - Bìa khoá dùng `brandSoft` hoặc màu trung tính.
- Font Inter cho chữ thường, Plus Jakarta Sans cho tiêu đề.
- Nút và thẻ "nổi" có gờ đáy, giống `--edge` trên web.

**Bổ sung:**

- **Nút bài trên lộ trình:** hình tròn khoảng 62pt, có gờ đáy.
  - Trạng thái được phân biệt bằng **độ đậm của màu xanh cộng ký hiệu**, không thêm màu.
  - Đã thuộc (`strength ≥ 0,8`): `primary` đặc, ký hiệu ★.
  - Mờ (`0,5–0,8`): nền `brandSoft`, viền `primary`, ký hiệu ★.
  - Nứt (`< 0,5`): nền `panel`, viền `lineStrong` nét đứt, ký hiệu ⚡ màu `fg`.
  - Bài kế tiếp: `primary` đặc có vòng `brandSoft` quanh, ký hiệu ▶.
  - Chưa học (`strength` null): nền `track`, số thứ tự bài.
- **Thẻ chương:** màu `primary` có gờ đáy (chương đã `mastered` thì thêm ★ cạnh tiêu đề), kèm nút 📖 mở bí kíp (`guidebookMd`). Chương chưa có bài hiện thẻ trung tính, ghi "Đang tạo bài…" hoặc "Tạo chương này".
- **Chip trạng thái** ở đầu màn: chuỗi ngày học và freeze. Chip dùng nền `panel`, icon đơn sắc, không dùng emoji màu.
- Mọi màn phải dùng token, không viết mã màu cứng. Sáng và tối đều phải kiểm.

## Mascot (nới luật cũ)

Luật cũ chỉ cho mascot xuất hiện ở trạng thái rỗng, tiến độ AI, màn lỗi và `celebrate` khi qua bài. Luật này nằm trong comment của `apps/mobile/src/components/mascot/index.tsx` và wrapper bên web. G6 thêm 3 chỗ, và cập nhật comment cho đúng:

1. **Lộ trình:** mascot đứng cạnh bài kế tiếp. Trạng thái `idle`; nếu hôm nay chưa học và chuỗi lớn hơn 0 thì `sleeping` để nhắc giữ chuỗi.
2. **Phản ứng sau khi kiểm tra:** đúng thì `happy`, sai thì `confused`. Mascot hiện trong khung phản hồi ở đáy màn.
3. **Tổng kết cuối bài:** `proud`, hoặc `celebrate` nếu bài này vừa làm cả chương đạt thành thạo.

Mascot vẫn đơn sắc (thân màu `primary`, mặt màu panel), không thêm hiệu ứng pháo giấy, và đứng yên khi bật giảm chuyển động.

## Điều hướng (đã duyệt)

Thanh tab: **Học · Ôn tập · Tạo · Thẻ · Tôi**

| Tab mới | Thay cho             | Nội dung                                                                                                                     |
| ------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Học     | `index` và `courses` | Lộ trình của khoá đang học. Bấm tên khoá ở đầu màn thì mở sheet chuyển khoá: các khoá gần đây, "Tất cả khoá học", "Tạo khoá" |
| Ôn tập  | (mới), gom `review`  | Kho lỗi sai theo khoá, thẻ đến hạn, các bài đang nứt                                                                         |
| Tạo     | `create`             | Giữ chức năng, đổi style                                                                                                     |
| Thẻ     | `decks`              | Giữ chức năng, đổi style                                                                                                     |
| Tôi     | `progress`           | Chuỗi ngày học và freeze, XP, thống kê, mục tiêu phút; lối vào cài đặt, bạn bè, thông báo, gói dịch vụ                       |

## Các màn và dữ liệu

| Màn            | API                                                                     | Ghi chú                                                                                                                                                                                             |
| -------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Học: lộ trình  | `GET /courses/:id/path`, `GET /auth/me/prefs`, `GET /progress/overview` | Lộ trình zig-zag. Nút "Tạo chương" dùng `POST /units/:id/generate`. Chương đang sinh thì poll như màn tiến độ AI hiện có                                                                            |
| Chuyển khoá    | `PATCH /auth/me/prefs { activeCourseId }`                               | Chưa có khoá đang học thì lấy khoá mở gần nhất, nếu không có thì hiện trạng thái rỗng kèm nút "Nhập tài liệu"                                                                                       |
| Đọc bài        | (giữ API hiện có)                                                       | Đổi style; giữ trích dẫn `[n]`, TTS, xem nguồn                                                                                                                                                      |
| Làm bài        | (giữ API hiện có) cùng `/exercise/check`                                | Một câu mỗi màn với thanh tiến độ. Đủ các dạng: trắc nghiệm, đúng/sai, điền khuyết có ngân hàng từ, trả lời ngắn có STT, nối cặp, sắp xếp. Khung phản hồi ở đáy hiện mascot, giải thích và `source` |
| Tổng kết bài   | kết quả nộp bài                                                         | Điểm, XP, mascot `proud` / `celebrate`                                                                                                                                                              |
| Ôn tập         | `GET /reviews/mistakes`, `POST /reviews/mistakes/:id`, `/reviews/queue` | Luyện lỗi sai dùng chung khung làm bài; câu đúng 2 lần thì báo "Đã khép"                                                                                                                            |
| Chuỗi ngày học | `progress/overview`                                                     | Bấm chip 🔥 thì mở sheet giải thích chuỗi, freeze, và cách nhận freeze sau mỗi 7 ngày                                                                                                               |
| Mục tiêu phút  | `PATCH /auth/me/prefs { dailyGoalMinutes }`                             | Chọn 5, 10, 15 hoặc 20 phút trong tab Tôi                                                                                                                                                           |

## Thứ tự làm (mỗi phần mở một PR)

1. **Nền tảng:** chỉnh token, các component có gờ (nút, thẻ, chip, nút bài), mascot theo luật mới, thanh tab mới. Tạm thời các tab vẫn trỏ về màn cũ.
2. **Học:** lộ trình, chuyển khoá, bí kíp, sinh chương.
3. **Làm bài:** khung một câu mỗi màn, khung phản hồi, tổng kết bài.
4. **Ôn tập:** kho lỗi sai, thẻ đến hạn.
5. **Tôi, Tạo, Thẻ:** đổi style, sheet chuỗi ngày học, mục tiêu phút. Gỡ các màn cũ không còn dùng.

## Quyết định của người viết (sau khi rà như người xây)

- **Bài kế tiếp:** bài đầu tiên chưa `COMPLETED` trong `/path`, đi theo thứ tự chương rồi đến thứ tự bài. Nếu mọi bài đã xong thì lấy bài có `strength` thấp nhất.
- **"Hôm nay chưa học":** so `progress/overview.lastStudyDay` với ngày hôm nay theo `APP_TIMEZONE`. Thiếu dữ liệu thì mascot ở trạng thái `idle`.
- **Tổng kết bài:** lấy điểm và `lessonCompleted` từ kết quả nộp bài, XP lấy từ overview. Trạng thái `celebrate` khi gọi lại `/path` sau lúc nộp thì thấy chương chuyển sang `mastered=true`.
- **Luồng làm bài:** giữ luồng phiên bài tập hiện có (`features/exercises`, `/exercise/check` theo từng câu, nộp cả bài ở cuối) và các renderer dạng câu đã làm ở G3. Chỉ đổi khung sang một câu mỗi màn và thêm khung phản hồi.
- **"Đã khép":** do server quyết, đọc từ `resolved` trong phản hồi `POST /reviews/mistakes/:id`. Client không tự đếm.
- **Hằng số G5** (7 ngày, tối đa 2 freeze, mục tiêu 5/10/15/20 phút): ghi cứng trong chữ giải thích. Lấy mục tiêu phút từ contracts (`dailyGoalMinutesSchema`).
- **Offline:** các màn mới dùng cache React Query sẵn có, chỉ đọc. Nút "Kiểm tra" và luyện lỗi sai cần mạng; mất mạng thì báo lỗi như hiện nay. Hàng chờ offline của thẻ giữ nguyên.
- **Contracts:** G6 không sửa `packages/contracts`.
- **Khả năng truy cập:** trạng thái bài không chỉ thể hiện bằng màu.
  - Mỗi nút bài có ký hiệu riêng: ★ thuộc, ★ nhạt mờ, ⚡ nứt, ▶ kế tiếp, số thứ tự nếu chưa học.
  - Có `accessibilityLabel` dạng "Bài 3, cần ôn lại".
  - Mỗi PR chụp màn hình cả sáng lẫn tối trên emulator và đính kèm vào PR.
- **Route:**
  - Giữ tên file tab hiện có để không đổi URL: `index` là Học, `decks` là Thẻ, `create` là Tạo, `progress` là Tôi.
  - Tab Ôn tập là file mới `(tabs)/practice.tsx`.
  - `courses` vẫn là một route nhưng ẩn khỏi thanh tab (`href: null`), dùng làm màn "Tất cả khoá học". Sheet chuyển khoá có link tới màn này.
  - `review` giữ nguyên route, mở từ tab Ôn tập.
  - Không route nào trong `routes.ts` đổi đường dẫn.
- **Đường vào các tính năng cũ:**
  - **Tạo:** nhập tài liệu, tạo bộ thẻ.
  - **Học:** menu của khoá gồm chia sẻ, sửa, xoá, xem tài liệu, dung lượng.
  - **Tôi:** cài đặt (giọng đọc TTS, giao diện, nhắc ôn), bạn bè, thông báo, gói dịch vụ, góp ý/báo cáo, chế độ tập trung, admin (chỉ admin thấy).
  - Màn bài học giữ TTS, STT và xem nguồn.

## Để lại cho người xây

- Bố cục zig-zag cụ thể (độ lệch, khoảng cách) và hoạt ảnh chuyển màn.
- Chọn hình hay ký hiệu cho icon tab, dùng bộ `icon.tsx` đã có.
- Cách poll khi chương đang sinh, dùng lại hook tiến độ AI hiện có.
- Chuyển trang (`/courses` cũ → tab Học) theo đúng quy ước `routes.ts`.
