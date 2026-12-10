# Chia sẻ khoá học (web + mobile) — thiết kế

Ngày: 2026-12-09 · Trạng thái: chờ duyệt · Nối tiếp PR #37 (F4-1 deep link)

## 1. Mục đích

Chủ khoá học muốn cho người khác **học cùng một khoá học** mà không phải gửi lại tài liệu hay sinh lại bài.
Hiện link chia sẻ của PR #37 chỉ chủ tài khoản mở được (server kiểm `ownerId`), nên chia sẻ thực chất vô dụng.

Thành công khi: chủ chia sẻ cho bạn bè hoặc gửi link → người nhận thấy khoá học trong tab "Khóa học" của họ,
học được, tiến độ của riêng họ; chủ vẫn toàn quyền và kiểm soát được ai đang học; web và mobile hành xử giống nhau.

## 2. Mục tiêu / không làm / không được xảy ra

**Mục tiêu**

- Chia sẻ cho bạn bè trong app (cấp quyền ngay) và qua link (ai có link, đã đăng nhập, mở là tự tham gia).
- Người được chia sẻ chỉ học; gỡ được khoá học khỏi danh sách của mình.
- Chủ có hai kiểu xoá: gỡ khỏi danh sách của mình (khoá học đóng băng) hoặc xoá hẳn (báo cho người học).
- Chủ xem danh sách người học, gỡ từng người, tắt link, tạo link mới.
- Hộp thông báo trong app (web + mobile) và push khi app tắt (Android).

**Không làm (bản đầu)**

- Chia sẻ bộ thẻ (`Deck`/`Flashcard`): lịch SM-2 nằm trên thẻ của chủ, chia sẻ sẽ ghi đè. Bộ thẻ vẫn riêng của chủ.
- Quyền sửa cho người được chia sẻ (`EDITOR` có trong enum nhưng không dùng).
- Push trên iOS (chưa có tài khoản Apple Developer trả phí). Code gửi push dùng chung, chỉ thiếu credential iOS.
- Push trình duyệt (web push), email thông báo.
- Chuyển quyền sở hữu.

**Không được xảy ra**

- Người được chia sẻ sửa/xoá được nội dung gốc qua bất kỳ API nào.
- Lộ khoá học cho người không có quyền (đoán id, link đã tắt).
- Tiến độ của người này ghi đè tiến độ của người khác.
- Xoá hẳn mà người học không được báo.

## 3. Ràng buộc

- Monorepo: `apps/api` (NestJS + Prisma), `apps/worker` (BullMQ), `apps/web` (Next.js), `apps/mobile` (Expo SDK 58), `packages/contracts` (Zod, dùng chung web/mobile).
- Mọi body/param mới phải có schema Zod trong `@learn/contracts` (đối chiếu `contractsHash`).
- Mobile có chế độ Testing (`src/lib/testing/core.js`): route mới phải có mock tương ứng.
- Push cần APK build (`mobile-apk.yml`), Expo Go không nhận push.
- Tiến độ đã tách theo người: `LearningProgress`, `CardSchedule` (câu hỏi bài tập) — giữ nguyên.

## 4. Các cách đã cân nhắc

| Cách                                                            | Ưu                                                                                   | Nhược                                                                               |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| **A. Dùng chung khoá học gốc + danh sách thành viên** (đã chọn) | Chủ sửa thì người học thấy ngay; xoá hẳn báo được đúng người; không nhân bản dữ liệu | Phải rà mọi chỗ kiểm `ownerId`; cần test quyền từng API                             |
| B. Sao chép khoá học cho người nhận                             | Không đụng kiểm quyền                                                                | Không cập nhật theo chủ; xoá hẳn không ảnh hưởng ai, trái yêu cầu; nhân bản dữ liệu |

Chọn A vì B đi ngược yêu cầu "xoá hẳn thì người khác nhận thông báo".

## 5. Thiết kế đã chốt

### 5.1 Dữ liệu (Prisma)

- **`CourseMember`** (đã có, chưa dùng): thêm `source` (`FRIEND` | `LINK`), `addedById`, quan hệ tới `Course`/`User` (`onDelete: Cascade`), index `[userId]`.
  Chủ **không** có dòng `CourseMember`; quyền chủ vẫn suy từ `Course.ownerId`. Người được chia sẻ có `role = VIEWER`.
- **`Course`**: thêm `ownerHiddenAt DateTime?` — chủ đã "gỡ khỏi danh sách của mình" (đóng băng).
- **`CourseShareLink`**: `id`, `courseId` (unique — mỗi khoá một link đang dùng), `token` (ngẫu nhiên ≥ 128 bit, base64url, unique), `createdAt`, `revokedAt?`.
  "Tạo link mới" = đặt `revokedAt` cho link cũ + tạo dòng mới (bỏ unique `courseId`, thay bằng unique partial theo `revokedAt IS NULL`, hoặc kiểm trong transaction).
- **`Notification`**: `id`, `userId`, `type` (`COURSE_SHARED` | `COURSE_DELETED` | `COURSE_ACCESS_REMOVED`), `payload Json` (courseId, courseTitle, actor name — chụp lại lúc tạo vì khoá học có thể đã bị xoá), `readAt?`, `createdAt`. Index `[userId, readAt, createdAt]`.
- **`PushToken`**: `id`, `userId`, `token` (unique, Expo push token), `platform`, `createdAt`, `lastSeenAt`.

### 5.2 Quyền

Một hàm dùng chung trong domain courses, ví dụ `courseAccess(courseId, userId) → 'OWNER' | 'VIEWER' | null`:

- `OWNER` nếu `ownerId = userId` và `deletedAt` null.
- `VIEWER` nếu có `CourseMember` và `deletedAt` null.
- Ngược lại `null` → API trả **404** (không phải 403, để không lộ khoá học tồn tại).

Áp dụng:

- **Đọc** (chi tiết khoá học, danh sách bài, nội dung bài, bài tập, nộp bài, tiến độ, hàng đợi ôn câu hỏi của khoá): `OWNER` hoặc `VIEWER`.
- **Sửa** (đổi tên, tài liệu, sinh bài AI cho khoá, đổi thứ tự, xoá bài, quản lý chia sẻ): chỉ `OWNER` **và** `ownerHiddenAt` null.
- Sinh bộ thẻ AI từ bài học: `OWNER` hoặc `VIEWER`; bộ thẻ tạo ra thuộc người gọi; trừ quota của người gọi.
- Danh sách khoá học (`GET /courses`): khoá mình sở hữu (trừ `ownerHiddenAt`) + khoá mình là thành viên. Mỗi item có `access: 'OWNER' | 'VIEWER'` và với `VIEWER` thì có `ownerName`.
- Khoá được chia sẻ **không** tính vào giới hạn số khoá học của người nhận.

Phải rà toàn bộ chỗ đang lọc `ownerId` / `findOwned` / `ownCourse` (courses, documents, learning/lessons, learning/progress, reviews, ai, flashcards khi gắn `courseId`) và quyết từng chỗ là đọc hay sửa.

### 5.3 Luồng

**Chia sẻ cho bạn bè** — chủ chọn ≥ 1 người trong danh sách bạn (`Friendship` đã chấp nhận) → tạo `CourseMember(source=FRIEND)` → `Notification COURSE_SHARED` + push cho từng người. Chỉ chia sẻ được cho người đang là bạn.

**Chia sẻ qua link** — chủ bật link → nhận URL `${APP_ORIGIN}/share/<token>`.

- Người mở link (web hoặc mobile, đã đăng nhập): `POST /share/<token>/join` → tạo `CourseMember(source=LINK)` nếu chưa có → chuyển tới khoá học. Chủ mở link của chính mình → đi thẳng tới khoá học.
- Chưa đăng nhập: giữ link, mở sau khi đăng nhập (mobile dùng cơ chế `holdLink`/`releaseLink` của PR #37; web dùng `?next=`).
- Link đã tắt / khoá đóng băng / khoá đã xoá → màn "Link không còn hiệu lực".
- Không gửi thông báo cho chủ khi có người tham gia qua link (bản đầu).

**Người được chia sẻ gỡ khoá học** — xoá dòng `CourseMember` của mình. Tiến độ giữ nguyên trong DB (tham gia lại thì học tiếp). Không báo cho chủ.

**Chủ gỡ khỏi danh sách của mình (đóng băng)** — đặt `ownerHiddenAt`, thu hồi link đang dùng. Người học tiếp tục học bình thường, không ai sửa được, link không nhận người mới. Chủ mở lại link cũ hoặc URL khoá học → khoá hiện lại (`ownerHiddenAt = null`), đủ quyền chủ; link vẫn tắt cho tới khi chủ tạo link mới.

**Chủ xoá hẳn** — hộp thoại xác nhận nêu số người đang học → soft delete (`deletedAt`) như hiện nay → tạo `Notification COURSE_DELETED` + push cho mọi thành viên → xoá các dòng `CourseMember`. Người học đang mở khoá đó nhận 404 → màn "Khoá học đã bị chủ sở hữu xoá".

**Chủ gỡ một người** — xoá `CourseMember` đó → `Notification COURSE_ACCESS_REMOVED` + push.

**Tắt link / tạo link mới** — `revokedAt` cho link hiện tại; tạo mới nếu chọn "tạo link mới". Thành viên đã vào giữ quyền.

### 5.4 Thông báo và push

- API ghi `Notification` trong cùng transaction với sự kiện, rồi đẩy job `notification-push` (BullMQ) với danh sách `notificationId`.
- Worker đọc `PushToken` của người nhận, gửi qua Expo Push API (`https://exp.host/--/api/v2/push/send`, theo lô ≤ 100); token báo `DeviceNotRegistered` thì xoá. Lỗi mạng: BullMQ retry có backoff; thất bại cuối cùng không ảnh hưởng thông báo trong app.
- Nội dung push: tiêu đề + 1 câu, `data: { url }` để bấm vào mở đúng màn (deep link).
- Mobile: xin quyền thông báo khi người dùng vào app lần đầu sau đăng nhập (đã có luồng nhắc học dùng `expo-notifications`), lấy `getExpoPushTokenAsync({ projectId })`, gửi `POST /push-tokens`; xoá token khi đăng xuất. Bỏ qua khi chạy Expo Go hoặc Testing.
- Hộp thông báo: icon chuông có số chưa đọc ở header (web: thanh trên; mobile: cạnh icon tài khoản ở tab "Học"). Danh sách, bấm vào mở đúng chỗ, "đánh dấu đã đọc tất cả". Lấy bằng polling khi app mở / focus (không làm realtime).

### 5.5 API mới (tên gợi ý)

| Method              | Path                                                  | Ai                 |
| ------------------- | ----------------------------------------------------- | ------------------ |
| GET                 | `/courses/:id/members`                                | chủ                |
| POST                | `/courses/:id/members` `{ userIds[] }`                | chủ                |
| DELETE              | `/courses/:id/members/:userId`                        | chủ                |
| DELETE              | `/courses/:id/membership`                             | thành viên (tự gỡ) |
| GET / POST / DELETE | `/courses/:id/share-link` (xem / tạo mới / tắt)       | chủ                |
| POST                | `/courses/:id/hide` · `/courses/:id/unhide`           | chủ                |
| DELETE              | `/courses/:id` (xoá hẳn, đã có) — thêm báo thành viên | chủ                |
| GET                 | `/share/:token` (xem trước: tên khoá, chủ, số bài)    | đã đăng nhập       |
| POST                | `/share/:token/join`                                  | đã đăng nhập       |
| GET                 | `/notifications` · POST `/notifications/read`         | mình               |
| POST / DELETE       | `/push-tokens`                                        | mình               |

Mọi body/response có schema trong `@learn/contracts`.

### 5.6 Giao diện (web và mobile giống nhau về nội dung)

- **Màn khoá học (chủ)**: nút "Chia sẻ" mở màn/ngăn Chia sẻ: chọn bạn bè · bật/tắt link, sao chép, tạo link mới · danh sách người đang học (tên, nguồn, ngày vào, nút gỡ).
- **Màn khoá học (người học)**: nhãn "Được chia sẻ bởi {tên}"; ẩn mọi nút sửa (tài liệu, sinh bài, đổi thứ tự, xoá bài); nút "Gỡ khỏi khoá học của tôi".
- **Menu xoá của chủ**: hai lựa chọn "Gỡ khỏi danh sách của tôi" và "Xoá hẳn khoá học" (xác nhận, nêu số người đang học).
- **Tab Khóa học**: khoá được chia sẻ có nhãn "Được chia sẻ"; khoá đóng băng không hiện với chủ.
- **Màn tham gia từ link**: không có bước xác nhận (đã chốt tự tham gia khi mở); chỉ hiện trạng thái đang tham gia và lỗi "Link không còn hiệu lực".
- **Chuông thông báo** như 5.4.

### 5.7 Quan hệ với PR #37

Giữ: bộ chuyển link (`contentPath`), `+native-intent.ts`, `holdLink`/`releaseLink`, App Links.
Đổi: nút "Chia sẻ" ở màn khoá học không gửi thẳng URL khoá học nữa mà mở màn Chia sẻ (5.6). Thêm `/share/<token>` vào `contentPath`, intent filter Android và route web.
Bỏ: nút Chia sẻ ở màn bộ thẻ (bộ thẻ chưa chia sẻ được) — hoặc giữ với ghi chú "chỉ bạn mở được".

## 6. Kiểm thử bắt buộc

- API: ma trận quyền cho **từng** endpoint đọc/sửa với 4 vai: chủ, thành viên, người lạ, chủ khi đóng băng. Người lạ luôn 404; thành viên gọi API sửa luôn 404/403.
- Join: token sai / đã tắt / khoá đóng băng / khoá đã xoá; join hai lần không tạo trùng.
- Xoá hẳn: mọi thành viên có `Notification`, `CourseMember` bị xoá, job push được đẩy.
- Worker: gửi theo lô, xoá token `DeviceNotRegistered`, retry.
- Web + mobile: test UI ẩn nút sửa với `VIEWER`; mock Testing cho route mới.
- Tay: 2 tài khoản trên APK Android — chia sẻ bạn bè, nhận push khi app tắt, bấm push mở đúng khoá; xoá hẳn → push + thông báo.

## 7. Để lại cho người làm

- Đặt tên bảng/cột, cách đảm bảo "một link đang dùng mỗi khoá".
- Vị trí đặt `courseAccess` và cách thay các truy vấn `ownerId` hiện có.
- Chu kỳ polling thông báo, số thông báo mỗi trang.
- Câu chữ thông báo/push (tiếng Việt, ngắn).
- Thứ tự giao việc giữa các thành viên nhóm.
