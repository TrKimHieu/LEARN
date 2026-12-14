# G5: Đóng băng chuỗi và UserPrefs

**Goal:**

- Chuỗi ngày học có đóng băng (freeze), theo spec §4 4.1.
- `UserPrefs` lưu khoá đang học và mục tiêu số phút, theo spec §5 5.1 và 5.2. Có API `GET/PATCH`.

**Spec:** `docs/FULL_FEATURE_SPEC.md` §4 4.1, §5 5.1–5.2, §6 G5.

## Rulings

- **R1:** chuỗi vẫn tính lúc đọc (`progress.service`), không cần cron.
  - Mỗi lần đọc, các khoảng trống phía trước hôm nay được lấp bằng freeze nếu còn đủ. Khoảng trống dài hơn số freeze còn lại thì không lấp phần nào, và chuỗi đứt ở đó.
  - Ngày đã dùng freeze được lưu vào `freezeUsedDays` và tính như ngày có học.
  - Freeze chỉ bị tiêu khi có người đọc tiến độ. Bất lợi: nếu không ai mở app thì freeze vẫn còn nguyên tới lần mở kế tiếp, và lúc đó mới được tiêu.
- **R2:** chuỗi chạm mốc bội số của 7 ngày thì được +1 freeze, tối đa 2. `lastAwardDay` ghi lại ngày của mốc đã thưởng để không thưởng trùng. Bỏ lỡ nhiều mốc liền nhau thì chỉ nhận 1.
- **R3:** ngày vẫn cắt theo `APP_TIMEZONE`, chưa dùng `User.timezone`. Cột này chưa được validate, mà truyền múi giờ sai vào SQL sẽ gây lỗi 500. Để làm sau.
- **R4:** `UserPrefs` gồm `dailyGoalMinutes` (5, 10, 15 hoặc 20; mặc định 10) và `activeCourseId`. Bỏ `difficulty` vì G3 đã hoãn độ khó. Bỏ `reminderHour` vì là P1.
- **R5:** route là `GET` và `PATCH /api/v1/auth/me/prefs`, đặt cạnh `PATCH /auth/me` có sẵn. `activeCourseId` phải là khoá người dùng đọc được, nếu không thì trả 404. Gửi `null` để bỏ chọn. Khoá bị mất quyền sau đó thì lúc đọc trả `null`.

## Tasks

1. Viết hàm thuần `core/srs/streak.ts` (tính chuỗi có freeze, thưởng freeze) kèm test.
2. DB: thêm `StreakState`, `UserPrefs` và migration. Contracts: thêm `streakFreezes` vào overview, thêm schema prefs.
3. Nối `progress.service` với `StreakState`.
4. Viết `PrefsService`, các route và test.
5. Gate, review, PR.
