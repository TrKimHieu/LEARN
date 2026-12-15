# G7 — Thiết kế lại luồng màn hình mobile (4 tab)

Ngày: 2026-12-15 · Phạm vi: `apps/mobile` · Kiểm kê nền: `2026-12-15-mobile-feature-inventory.md`
Mockup đã duyệt: `g7-ia-mockups.html` (6 màn: Học, Đổi khoá, Tạo khoá, Ôn, Thẻ, Tôi).

## 1. Ý định và lý do

Sau G6, giao diện đẹp hơn nhưng luồng vẫn rối. Người dùng (chính tác giả) không biết phải làm gì khi gặp tính năng. Ví dụ:

- muốn thêm tài liệu vào khoá đang học phải qua 5 bước;
- tab Thẻ mở ra là form tạo bộ thẻ;
- hai nơi cùng đóng vai "trang khoá";
- tab Ôn có nhiều lối rời rạc.

Việc chính khi mở app là **học tiếp khoá đang học**. Mọi màn xếp quanh việc đó. Việc hay làm nằm trước, việc hiếm làm vào menu.

## 2. Mục tiêu / không làm / phản mục tiêu

**Mục tiêu**

- Thanh tab 4 mục: **Học · Ôn · Thẻ · Tôi**.
- Thêm tài liệu vào khoá đang học: ≤ 2 chạm từ tab Học.
- Tạo khoá bắt đầu bằng chọn tệp. Tên khoá tự điền từ tên tệp.
- Mỗi tab có đúng một hành động chính, dễ thấy.
- Mỗi màn trống có một câu giải thích kèm một nút làm tiếp.

**Không làm**

- Không đổi API hay contracts. Chỉ dùng những gì G1–G6 đã có.
- Không làm lại web.
- Không thêm XP, tim, rương, bảng xếp hạng.

**Phản mục tiêu** (làm vậy là thất bại dù vẫn chạy)

- Màn nào đặt form hay nút hiếm dùng lên trước nội dung chính.
- Thêm màu ngoài primary và màu trung tính. Màu ok/bad chỉ dùng cho phản hồi đáp án.
- Chép nhận diện Duolingo: nhân vật, icon, màu xanh lá/hồng. Chỉ tham khảo bố cục.

## 3. Ràng buộc

- Bảng màu và token giữ nguyên `src/theme/tokens.ts` (màu của web). Mascot giữ nguyên 3 chỗ như G6.
- Tái dùng component có sẵn: `Sheet`, `LessonNode`, `UnitHeader`, `StatChip`, `Card`, `Button`, `QuestionCard`, `ActionBar`, `MeCard`, `CourseSwitcher`.
- `createCourseSchema`: `title` bắt buộc; `description` không bắt buộc; `language` là `'vi'|'en'`, mặc định `'vi'`.
- `useImport(courseId)` gắn với một khoá có sẵn, nên khoá phải được tạo trước khi chạy import (xem §5.3).
- Gate: `npx jest`, `npx tsc --noEmit`, `npx expo lint` 0 lỗi. Chỉ chạy prettier trên file đã sửa.

## 4. Các cách đã cân nhắc

1. **Sửa từng chỗ trên luồng cũ** (thêm nút, dời form). Rẻ, nhưng vẫn còn 2 trang khoá và 5 tab. Bị loại: người dùng muốn đập đi làm lại.
2. **3 tab Học · Ôn · Tôi, Thẻ nằm trong Ôn.** Gọn nhất, nhưng thẻ tự tạo bị giấu. Người dùng không chọn.
3. **4 tab Học · Ôn · Thẻ · Tôi, bố cục kiểu Duolingo.** ✅ **Đã chọn.** Người dùng chốt có tab Thẻ riêng, và bố cục tham khảo Duolingo cho quen tay.

## 5. Từng màn

### 5.1 Tab Học (`(tabs)/index`)

- **Thanh trên:**
  - avatar (→ tab Tôi);
  - **tên khoá ▾** (mở bảng đổi khoá §5.2);
  - StatChip streak, StatChip băng giữ streak;
  - chuông thông báo.
- **Banner unit:** dùng màu primary, gờ dưới `primaryEdge`. Hiện "Chương n · Bài x/y" và tên unit đang học. Nút Bí kíp ở mép phải. Banner luôn theo unit chứa bài kế tiếp.
- **Lộ trình:** giữ phần G6 (zigzag, mascot cạnh bài kế tiếp, sinh unit tiếp).
- **Màn trống** (chưa có khoá): mascot, câu "Bắt đầu bằng một tài liệu bạn đang cần học", nút "Chọn tài liệu" (→ §5.3). Màn này thay TodayView khi danh sách khoá rỗng.

### 5.2 Bảng đổi khoá (Sheet, mở từ tên khoá ▾)

- Danh sách mọi khoá (không giới hạn 5). Mỗi dòng: tên, "Bài x/y · n tài liệu", hoặc "Đang tạo bài…". Khoá đang học có dấu ✓.
- Nút ⋯ trên từng dòng mở **Quản lý khoá** (§5.7).
- Nút chính: **"+ Thêm tài liệu vào <khoá đang học>"**. Mở trình chọn tệp và chạy `useImport(activeId)`. Tiến độ hiện ngay trên banner tab Học.
- Nút phụ: "Tạo khoá mới từ tài liệu" (→ §5.3).

### 5.3 Tạo khoá (`course/new`, làm lại)

- Thứ tự:
  1. ô chọn tệp lớn;
  2. sau khi chọn, hiện thẻ tệp (tên, số trang, trạng thái đọc);
  3. ô "Tên khoá", tự điền bằng tên tệp bỏ đuôi, sửa được;
  4. nút "Tạo khoá và bắt đầu học".
- Bấm nút thì gọi `createCourse({ title })` → chạy import vào khoá mới → đặt khoá này làm khoá đang học (`patchPrefs`) → về tab Học.
- **Lỗi:**
  - Import lỗi sau khi đã tạo khoá: giữ khoá, báo lỗi ở banner kèm nút thử lại. Không xoá khoá.
  - Tạo khoá lỗi: báo lỗi ngay dưới nút, giữ tệp đã chọn.
- Mô tả và ngôn ngữ để mặc định, đổi trong Quản lý khoá.

### 5.4 Tab Ôn (`(tabs)/practice`)

- **Thẻ lớn "Hôm nay cần ôn N mục":** dòng chi tiết "x câu đến hạn · y lỗi sai · z thẻ", kèm nút **"Ôn ngay"**.
  - Ôn ngay chạy lần lượt: lỗi sai → câu đến hạn → thẻ. Mỗi phần dùng màn sẵn có. Xong một phần thì chuyển phần sau, có nút "Dừng".
- **"Chọn riêng":** Lỗi sai, Câu hỏi đến hạn, Bài cần ôn lại (tối đa 3). Mỗi dòng mở màn riêng như G6.
- **Màn trống** (N = 0): "Hôm nay bạn ôn xong rồi", kèm nút "Học bài tiếp" (→ tab Học).

### 5.5 Tab Thẻ (`(tabs)/decks`)

- **Thanh trên:** tiêu đề "Thẻ" và nút **+** (primary).
  - Nút + mở Sheet: "Bộ thẻ mới" (Sheet chỉ có ô tên và chọn khoá) và "Sinh thẻ bằng AI".
- **Thứ tự nội dung:**
  1. thẻ "N thẻ đến hạn" + nút Ôn (chỉ hiện khi N > 0);
  2. dòng nhắc "k thẻ AI đang chờ duyệt ›" (chỉ hiện khi có thẻ nháp);
  3. danh sách bộ thẻ.
- **Bỏ** form tạo bộ thẻ cố định trên màn.
- **Màn trống:** "Thẻ giúp nhớ thuật ngữ. Để AI sinh từ tài liệu của bạn", nút "Sinh thẻ bằng AI", và link phụ "Tự tạo bộ thẻ".

### 5.6 Tab Tôi (`(tabs)/progress`)

- **Thứ tự:**
  1. hồ sơ (tên, gói, "Nâng cấp ›");
  2. 2 ô streak / băng giữ (bấm mở Sheet giải thích như G6);
  3. mục tiêu ngày (radio);
  4. danh sách: Tiến độ theo khoá, Thông báo, Cài đặt và tài khoản, Quản trị (chỉ ADMIN).
- **Bỏ** link Pomodoro và Bạn học.
- Lịch sử làm bài chuyển vào "Tiến độ theo khoá".

### 5.7 Quản lý khoá (`course/[courseId]`, làm lại)

- Không còn chiếu lộ trình, vì lộ trình ở tab Học.
- **Thứ tự:**
  1. tên và mô tả, nút Sửa (sửa luôn ngôn ngữ);
  2. **Tài liệu**: danh sách mở sẵn, nút "+ Thêm tài liệu";
  3. Chia sẻ (SharePanel như cũ);
  4. **Vùng nguy hiểm** ở cuối, tách khỏi phần trên: Ẩn / Gỡ khỏi danh sách / Xoá hẳn / Báo cáo (theo quyền như cũ).
- Nút "Học khoá này" ở đầu màn: đặt làm khoá đang học và chuyển sang tab Học.

## 6. Bỏ và dời

| Cái cũ                                                    | Xử lý                                                                                    |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Tab Tạo (`create.tsx`, `create-sheet.tsx`)                | Xoá. Lối tạo nằm trong bảng đổi khoá và nút + ở tab Thẻ                                  |
| Màn `courses.tsx` (danh sách khoá ẩn)                     | Xoá. Bảng đổi khoá thay thế                                                              |
| `focus.tsx` (Pomodoro), `friends.tsx` (bạn học, xếp hạng) | Xoá màn, route và link. API server giữ nguyên                                            |
| Nút Pomodoro trong bài học                                | Xoá                                                                                      |
| `today-view.tsx`                                          | Xoá. Màn trống của tab Học thay thế. Server cũ không có `/path`: báo lỗi kèm nút thử lại |
| Deep link tới route đã xoá                                | `+not-found` dẫn về tab Học                                                              |

## 7. Phần để người làm tự quyết

- Tên file và chia component.
- Cách nối 3 phần của "Ôn ngay" (một màn điều phối hay `router.replace` nối tiếp).
- Icon cho các dòng danh sách (lấy từ bộ icon có sẵn).
- Cách chia PR. Gợi ý thứ tự:
  1. tab + xoá màn thừa;
  2. Học + đổi khoá + tạo khoá;
  3. Ôn;
  4. Thẻ;
  5. Tôi + quản lý khoá.

## 8. Kiểm thử bắt buộc

- Bảng đổi khoá: bấm "+ Thêm tài liệu" thì gọi import với `activeId`.
- Tạo khoá:
  - tên tự điền bỏ đuôi tệp;
  - tạo lỗi thì giữ tệp;
  - import lỗi thì không xoá khoá.
- Ôn ngay: thứ tự lỗi sai → đến hạn → thẻ, bỏ qua phần có 0 mục.
- Tab Thẻ: không render form khi mở; màn trống có nút AI.
- Tab Tôi: không còn link Pomodoro hay Bạn học; Quản trị chỉ hiện với ADMIN.
- Route đã xoá → `+not-found` → tab Học.
