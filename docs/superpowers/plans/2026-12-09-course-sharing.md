# Chia sẻ khoá học — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chủ khoá học chia sẻ cho bạn bè hoặc qua link; người được chia sẻ chỉ học; chủ quản lý người học, đóng băng hoặc xoá hẳn (báo + push) — đồng bộ web và mobile.

**Architecture:** Dùng chung khoá học gốc (cách A). Quyền đọc = chủ **hoặc** có dòng `CourseMember`; quyền sửa = chủ và khoá chưa đóng băng. Thông báo ghi vào bảng `Notification` trong cùng transaction, push đi qua hàng đợi BullMQ `notification-push` do `apps/worker` gửi tới Expo Push API.

**Tech Stack:** Prisma (`packages/db`), NestJS + Vitest (`apps/api`), BullMQ worker (`apps/worker`), Zod (`packages/contracts`), Next.js + Vitest (`apps/web`), Expo SDK 58 + Jest (`apps/mobile`).

**Spec:** `docs/superpowers/specs/2026-12-09-course-sharing-design.md`

## Global Constraints

- Người không có quyền: API trả **404** (không 403), mọi endpoint.
- `VIEWER` không gọi được bất kỳ API sửa nào của khoá học (tài liệu, sinh bài AI, đổi tên, đổi thứ tự, xoá bài, quản lý chia sẻ).
- Chủ **không** có dòng `CourseMember`; quyền chủ suy từ `Course.ownerId`.
- Token link: ≥ 128 bit ngẫu nhiên, base64url. URL chia sẻ: `${origin}/share/<token>`.
- Khoá được chia sẻ không tính vào giới hạn số khoá học của người nhận. Sinh bộ thẻ AI trừ quota người gọi.
- Bộ thẻ (`Deck`/`Flashcard`) không chia sẻ.
- Push chỉ Android (Expo Push). Không gửi push khi chạy Expo Go hoặc chế độ Testing.
- Mọi body/response mới có schema trong `@learn/contracts`; mobile Testing (`src/lib/testing/core.js`) có mock cho mọi route mới.
- Câu chữ giao diện tiếng Việt. Không thêm dòng co-author vào commit.

## Review Focus

1. **Bỏ sót một truy vấn còn lọc `ownerId`** → thành viên bị 404 khi học, hoặc ngược lại một API sửa lọt quyền. Test ma trận quyền ở Task 2 phủ mọi endpoint trong `courses`, `learning`, `documents`, `ai`, `reviews`, `feedback`, `flashcards` (gắn `courseId`).
2. **Mở link hai lần / hai máy cùng lúc** → không được tạo trùng `CourseMember`, không lỗi 500. Test ở Task 4 (`join` song song trả 200 cả hai).
3. **Chủ mở link của chính mình hoặc link đã tắt** → chủ đi thẳng tới khoá (và bỏ đóng băng), người khác thấy "Link không còn hiệu lực". Test ở Task 4.
4. **Người học đang mở khoá thì chủ xoá hẳn** → màn "Khoá học đã bị chủ sở hữu xoá" thay vì lỗi chung. Test UI ở Task 6 và Task 7.
5. **Token push hết hạn / máy gỡ app** → worker xoá token `DeviceNotRegistered`, không retry mãi. Test ở Task 5.

---

### Task 1: Schema DB + contracts

**Files:**

- Modify: `packages/db/prisma/schema.prisma` (models `Course`, `CourseMember`, `User`)
- Create: `packages/db/prisma/migrations/20261209100000_course_sharing/migration.sql` (sinh bằng `npm run db:migrate -w packages/db -- --name course_sharing`)
- Create: `packages/contracts/src/sharing.ts`, `packages/contracts/src/notification.ts`
- Modify: `packages/contracts/src/course.ts`, `packages/contracts/src/index.ts`
- Test: `packages/contracts/src/__tests__/sharing.test.ts`

**Interfaces — Produces:**

- Prisma:
  - `CourseMember { id, courseId, userId, role CourseMemberRole @default(VIEWER), source CourseMemberSource, addedById String?, addedAt }`, quan hệ `course`/`user` `onDelete: Cascade`, `@@unique([courseId, userId])`, `@@index([userId])`.
  - `enum CourseMemberSource { FRIEND LINK }`.
  - `Course.ownerHiddenAt DateTime?`, `Course.members CourseMember[]`, `Course.shareLinks CourseShareLink[]`.
  - `CourseShareLink { id, courseId, token String @unique, createdAt, revokedAt DateTime? }`, `@@index([courseId, revokedAt])`.
  - `Notification { id, userId, type NotificationType, payload Json, readAt DateTime?, createdAt }`, `@@index([userId, readAt, createdAt])`.
  - `enum NotificationType { COURSE_SHARED COURSE_DELETED COURSE_ACCESS_REMOVED }`.
  - `PushToken { id, userId, token String @unique, platform String, createdAt, lastSeenAt }`.
- Contracts (`sharing.ts`):
  - `courseAccessSchema = z.enum(['OWNER','VIEWER'])`.
  - `courseMemberSchema = { userId, displayName, source: z.enum(['FRIEND','LINK']), addedAt }`; `courseMembersResponseSchema = { members: courseMemberSchema[] }`.
  - `addCourseMembersSchema = { userIds: z.array(uuid).min(1).max(50) }`.
  - `shareLinkSchema = { url: z.string().url(), createdAt } | null` → `shareLinkResponseSchema = { link: shareLinkSchema.nullable() }`.
  - `shareTokenParamSchema = z.string().regex(/^[A-Za-z0-9_-]{22,64}$/)`.
  - `sharePreviewSchema = { courseId, title, ownerName, lessonCount }`; `joinShareResponseSchema = { courseId, access: courseAccessSchema }`.
- Contracts (`notification.ts`):
  - `notificationSchema = { id, type: z.enum([...3 loại]), payload: { courseId, courseTitle, actorName }, readAt: nullable, createdAt }`.
  - `notificationListSchema = { notifications: notificationSchema[], unread: z.number().int() }`.
  - `markNotificationsReadSchema = { ids: uuid[] } | { all: true }`.
  - `registerPushTokenSchema = { token: z.string().startsWith('ExponentPushToken['), platform: z.enum(['android','ios']) }`.
- `courseSummarySchema` và `courseDetailSchema` thêm `access: courseAccessSchema`, `ownerName: z.string().nullable()` (null khi là chủ); `courseDetailSchema` thêm `ownerHidden: z.boolean()`.

- [ ] **Step 1: Viết test contracts** — `sharing.test.ts`: `shareTokenParamSchema` chấp nhận token 22 ký tự base64url, từ chối `../x` và `a%2Fb`; `registerPushTokenSchema` từ chối `abc`; `addCourseMembersSchema` từ chối mảng rỗng.
- [ ] **Step 2: Chạy, xác nhận fail** — `npx vitest run packages/contracts/src/__tests__/sharing.test.ts` → FAIL (module chưa có).
- [ ] **Step 3: Viết schema Prisma + contracts như Interfaces; sinh migration.**
- [ ] **Step 4: Chạy lại** — test trên PASS. `access`/`ownerName` là trường bắt buộc: trong task này sửa luôn mock Testing mobile (`toSummary`/`toDetail` trả `access: 'OWNER', ownerName: null`) và chỗ API dựng summary/detail (tạm trả `'OWNER'`); `npm run typecheck --workspaces --if-present` → 0 lỗi.
- [ ] **Step 5: Commit** — `feat(db,contracts): bảng chia sẻ khoá học, thông báo, push token`.

---

### Task 2: Quyền đọc/sửa khoá học ở API

**Files:**

- Create: `apps/api/src/domains/courses/application/course-access.ts`
- Modify: `apps/api/src/domains/courses/infrastructure/repositories/course.repository.ts`, `courses.service.ts`
- Modify (đổi lọc `ownerId` sang đọc/sửa): `learning/application/lessons.service.ts`, `learning/application/progress.service.ts`, `learning/infrastructure/repositories/lesson.repository.ts`, `reviews/infrastructure/review.repository.ts`, `feedback/infrastructure/feedback.repository.ts`, `flashcards/infrastructure/flashcard.repository.ts:24`, `documents/application/documents.service.ts:249-255`, `ai/application/ai.service.ts:45,110`
- Test: `apps/api/src/domains/courses/application/__tests__/course-access.test.ts`, `apps/api/src/integration/sharing.integration.test.ts` (phần ma trận quyền)

**Interfaces:**

- Consumes: Prisma models Task 1.
- Produces (`course-access.ts`):
  - `readableCourseWhere(userId: string): Prisma.CourseWhereInput` → `{ deletedAt: null, OR: [{ ownerId: userId }, { members: { some: { userId } } }] }`. Chủ vẫn đọc được khoá đã đóng băng (mở bằng URL); **danh sách** `/workspace` lọc thêm `ownerHiddenAt: null` cho khoá mình sở hữu.
  - `writableCourseWhere(userId: string): Prisma.CourseWhereInput` → `{ deletedAt: null, ownerId: userId, ownerHiddenAt: null }`.
  - `CourseRepository.findReadable(courseId, userId, db?)`, `CourseRepository.findWritable(courseId, userId, db?)` (đổi tên `findOwned` → `findWritable`; giữ export cũ không cần).
  - `CourseRepository.accessOf(course, userId): 'OWNER' | 'VIEWER'`.
- Phân loại (đọc = `findReadable`/`readableCourseWhere`, sửa = `findWritable`):
  - **Đọc:** `CoursesService.getDetail`, `listForOwner` (đổi tên `listForUser`), `LessonsService.listSummaries`, `getLessonRead`, `getLessonSources`, `startLesson`, `ProgressService.courseProgress`, `perCourse`, `LessonRepository.assertAccessible`, `review.repository accessibleLesson`, `feedback.repository` (cả 2 chỗ), bài tập/nộp bài, `ai.service` khi sinh **bộ thẻ** từ bài học.
  - **Sửa:** `CoursesService.patch`, `remove`, `LessonsService.patchLesson`, `reorderLessons`, `deleteLesson`, `documents.service`, `ai.service` sinh **bài học**, `flashcard.repository:24` (gắn bộ thẻ vào khoá → đọc, vì bộ thẻ thuộc người gọi).
  - **Giữ theo chủ:** `usage-counter.repository` (giới hạn số khoá chỉ đếm khoá mình sở hữu), `ProgressService.overview` đếm khoá (đếm cả khoá được chia sẻ — dùng `readableCourseWhere`).

- [ ] **Step 1: Unit test** `course-access.test.ts`: `readableCourseWhere('u1')` có nhánh `members.some.userId === 'u1'`; `writableCourseWhere('u1').ownerHiddenAt === null`.
- [ ] **Step 2: Integration test ma trận quyền** trong `sharing.integration.test.ts` (dùng pattern `requireSandbox`, đăng ký 3 user một lần: `owner`, `viewer`, `stranger`; seed `CourseMember` cho viewer trực tiếp bằng `prisma`):
  - viewer: `GET /courses/:id` 200 với `access:'VIEWER'`, `ownerName` = tên chủ; `GET .../lessons`, đọc bài, bắt đầu bài, nộp bài tập → 200; `PATCH /courses/:id`, `DELETE /courses/:id`, upload tài liệu, sinh bài AI, đổi thứ tự, xoá bài → **404**.
  - stranger: mọi endpoint trên → 404.
  - `GET /workspace` của viewer chứa khoá đó với `access:'VIEWER'`.
  - Tiến độ: viewer hoàn thành bài 1 → `courseProgress` của owner không đổi.
  - Giới hạn số khoá: viewer ở gói Free tạo khoá mới vẫn được dù đang là thành viên 1 khoá.
- [ ] **Step 3: Chạy** — `npm test -w apps/api -- course-access` FAIL; integration FAIL.
- [ ] **Step 4: Cài đặt** theo phân loại trên. `grep -rn "ownerId" apps/api/src/domains` sau khi sửa chỉ còn: `course.repository` (create, `writableCourseWhere`), `usage-counter`, `admin`.
- [ ] **Step 5: Chạy** — unit + integration PASS; `npm test -w apps/api` toàn bộ PASS.
- [ ] **Step 6: Commit** — `feat(api): quyền đọc cho thành viên khoá học`.

---

### Task 3: API thông báo + push token + hàng đợi

**Files:**

- Create: `apps/api/src/domains/notifications/` (`notifications.module.ts`, `application/notifications.service.ts`, `infrastructure/notification.repository.ts`, `presentation/notifications.controller.ts`)
- Modify: `apps/api/src/infra/services.ts` (thêm `QUEUE_NAMES.notificationPush = 'notification-push'`, `QueueService.notificationPush`), `apps/api/src/app.module.ts`
- Test: `apps/api/src/domains/notifications/application/__tests__/notifications.service.test.ts`

**Interfaces — Produces:**

- `NotificationsService.notify(tx: Prisma.TransactionClient, userIds: string[], type: NotificationType, payload: { courseId; courseTitle; actorName }): Promise<string[]>` — tạo `Notification` trong transaction của người gọi, trả id.
- `NotificationsService.enqueuePush(ids: string[]): Promise<void>` — gọi **sau** commit; job data `{ notificationIds: string[] }`, `attempts: 5`, backoff exponential 30 s.
- Endpoints: `GET /notifications?limit=30` → `notificationListSchema`; `POST /notifications/read` (`markNotificationsReadSchema`) → `{ ok: true }`; `POST /push-tokens` (upsert theo `token`, cập nhật `userId`, `lastSeenAt`) → `{ ok: true }`; `DELETE /push-tokens/:token` (chỉ xoá token của mình) → `{ ok: true }`.

- [ ] **Step 1: Test service** — `notify` tạo đúng N dòng với payload; `enqueuePush([])` không đẩy job; đánh dấu đã đọc chỉ ảnh hưởng thông báo của chính user (id của user khác bị bỏ qua).
- [ ] **Step 2: Chạy** → FAIL.
- [ ] **Step 3: Cài đặt.**
- [ ] **Step 4: Chạy** → PASS. Thêm vào `sharing.integration.test.ts`: user B không đọc/đánh dấu được thông báo của A; `POST /push-tokens` cùng token từ user khác chuyển token sang user mới.
- [ ] **Step 5: Commit** — `feat(api): hộp thông báo và push token`.

---

### Task 4: API chia sẻ (thành viên, link, đóng băng, xoá hẳn)

**Files:**

- Create: `apps/api/src/domains/courses/application/sharing.service.ts`, `apps/api/src/domains/courses/presentation/sharing.controller.ts`, `apps/api/src/domains/courses/infrastructure/repositories/sharing.repository.ts`
- Modify: `courses.service.ts` (`remove` báo thành viên), `courses.module.ts` (import `NotificationsModule`, `GamificationModule` để kiểm bạn bè)
- Test: `apps/api/src/domains/courses/application/__tests__/sharing.service.test.ts`, `apps/api/src/integration/sharing.integration.test.ts`

**Interfaces:**

- Consumes: `findWritable`, `findReadable` (Task 2); `NotificationsService.notify/enqueuePush` (Task 3); kiểm bạn bè qua `FriendsService` (hàm hiện có trả danh sách bạn đã chấp nhận — dùng lại, không viết truy vấn mới).
- Produces — endpoints (chủ = `findWritable`, ngược lại 404):

| Method | Path                           | Hành vi                                                                                                                                                                                                                                  |
| ------ | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/courses/:id/members`         | danh sách thành viên                                                                                                                                                                                                                     |
| POST   | `/courses/:id/members`         | chỉ id là bạn đã chấp nhận; bỏ qua id đã là thành viên; tạo `source=FRIEND`; `COURSE_SHARED` cho người mới                                                                                                                               |
| DELETE | `/courses/:id/members/:userId` | xoá + `COURSE_ACCESS_REMOVED`                                                                                                                                                                                                            |
| DELETE | `/courses/:id/membership`      | thành viên tự gỡ (`findReadable` và không phải chủ); không thông báo                                                                                                                                                                     |
| GET    | `/courses/:id/share-link`      | link đang dùng hoặc `null`                                                                                                                                                                                                               |
| POST   | `/courses/:id/share-link`      | thu hồi link đang dùng (nếu có) + tạo mới, trong 1 transaction                                                                                                                                                                           |
| DELETE | `/courses/:id/share-link`      | thu hồi                                                                                                                                                                                                                                  |
| POST   | `/courses/:id/hide`            | `ownerHiddenAt = now`, thu hồi link                                                                                                                                                                                                      |
| POST   | `/courses/:id/unhide`          | chủ (`ownerId` khớp, `deletedAt` null, bỏ qua `ownerHiddenAt`) → `ownerHiddenAt = null`                                                                                                                                                  |
| GET    | `/share/:token`                | preview; token không tồn tại/đã thu hồi/khoá đóng băng/đã xoá → 404 `SHARE_LINK_INVALID`; chủ gọi với khoá đang đóng băng → 200                                                                                                          |
| POST   | `/share/:token/join`           | chủ → `{ courseId, access:'OWNER' }` (và `unhide` nếu đang đóng băng, kể cả link đã thu hồi); người khác: link hợp lệ → `createMany skipDuplicates` `source=LINK` → `{ courseId, access:'VIEWER' }`; đã là thành viên → 200 cùng kết quả |
| DELETE | `/courses/:id` (đã có)         | trong 1 transaction: soft delete + `notify(COURSE_DELETED)` cho mọi thành viên + xoá `CourseMember`; sau commit `enqueuePush`                                                                                                            |

- Token: `crypto.randomBytes(16).toString('base64url')`. URL trả về: `${env.APP_URL}/share/${token}`.

- [ ] **Step 1: Unit test service** — thêm bạn không phải bạn bè bị bỏ qua (trả 0 người thêm); tạo link mới thu hồi link cũ; `hide` thu hồi link.
- [ ] **Step 2: Integration test** (nối vào file Task 2):
  - Bạn bè: owner kết bạn viewer → `POST members` → viewer thấy khoá trong `/workspace`, có 1 thông báo `COURSE_SHARED`.
  - Link: stranger `POST /share/:token/join` → `VIEWER`; gọi 2 lần song song (`Promise.all`) → cả hai 200, đúng 1 dòng `CourseMember`.
  - Owner `POST /share/:token/join` → `access:'OWNER'`, không tạo `CourseMember`.
  - `DELETE share-link` → stranger2 join → 404; stranger (đã vào) vẫn đọc được khoá.
  - `hide` → khoá biến khỏi `/workspace` của owner; owner `GET /courses/:id` 200 với `ownerHidden: true`, `PATCH` 404; viewer vẫn đọc, không sửa được; owner join link cũ → `OWNER`, khoá hiện lại; link vẫn 404 với người mới.
  - Gỡ thành viên → người đó 404 + thông báo `COURSE_ACCESS_REMOVED`.
  - Thành viên tự gỡ → 404 sau đó; `LearningProgress` của họ vẫn còn trong DB.
  - Xoá hẳn → mọi thành viên có `COURSE_DELETED` với `courseTitle` đúng; `CourseMember` của khoá = 0; job `notification-push` được đẩy (kiểm `queue.getJobCounts()`).
- [ ] **Step 3: Chạy** → FAIL. **Step 4: Cài đặt.** **Step 5: Chạy** → PASS, `npm test -w apps/api` PASS.
- [ ] **Step 6: Commit** — `feat(api): chia sẻ khoá học cho bạn bè và qua link`.

---

### Task 5: Worker gửi push

**Files:**

- Create: `apps/worker/src/processors/notification-push.processor.ts`, `apps/worker/src/processors/__tests__/notification-push.test.ts`
- Modify: `apps/worker/src/worker.module.ts` (đăng ký worker cho `notification-push`), `apps/worker/src/environment.ts` (`EXPO_ACCESS_TOKEN` tuỳ chọn)

**Interfaces:**

- Consumes: job `{ notificationIds: string[] }` (Task 3).
- Produces: `buildPushMessages(rows: { token; type; payload }[]): ExpoMessage[]` (thuần, để test) và processor gọi `POST https://exp.host/--/api/v2/push/send` theo lô ≤ 100 bằng `fetch`.
- Nội dung: `COURSE_SHARED` → title `"{actorName} chia sẻ khoá học"`, body `"{courseTitle}"`, `data.url = "/course/{courseId}"`; `COURSE_DELETED` → `"Khoá học đã bị xoá"`, body `"{actorName} đã xoá \"{courseTitle}\""`, `data.url = "/notifications"`; `COURSE_ACCESS_REMOVED` → `"Bạn không còn truy cập khoá học"`, body `"{courseTitle}"`, `data.url = "/notifications"`.

- [ ] **Step 1: Test** — `buildPushMessages` đúng title/body/url cho 3 loại; 250 token → 3 lô; ticket `{ status:'error', details:{ error:'DeviceNotRegistered' } }` → token đó bị xoá khỏi `PushToken`; HTTP 5xx → processor ném lỗi (để BullMQ retry).
- [ ] **Step 2: Chạy** `npm test -w apps/worker -- notification-push` → FAIL. **Step 3: Cài đặt.** **Step 4:** PASS.
- [ ] **Step 5: Commit** — `feat(worker): gửi push thông báo qua Expo`.

---

### Task 6: Web

**Files:**

- Create: `apps/web/src/features/sharing/` (`sharing-api.ts`, `share-panel.tsx`, `members-list.tsx`), `apps/web/src/features/notifications/` (`notifications-api.ts`, `notification-bell.tsx`), `apps/web/src/app/(app)/share/[token]/page.tsx`, `apps/web/src/app/(app)/notifications/page.tsx`
- Modify: `apps/web/src/app/(app)/courses/[courseId]/…` (nút Chia sẻ, chế độ VIEWER, menu xoá 2 lựa chọn, màn "đã bị xoá"), `apps/web/src/app/(app)/courses/page.tsx` (nhãn "Được chia sẻ"), `apps/web/src/app/(app)/layout.tsx` (chuông), luồng đăng nhập (giữ `?next=/share/<token>`)
- Test: các file `*.test.tsx` cạnh component

**Interfaces:**

- Consumes: endpoints Task 2–4, contracts Task 1.
- Hành vi:
  - `access === 'VIEWER'`: ẩn tài liệu, sinh bài, đổi thứ tự, xoá bài, đổi tên, Chia sẻ, Xoá; hiện "Được chia sẻ bởi {ownerName}" và nút "Gỡ khỏi khoá học của tôi" (xác nhận).
  - Chủ mở khoá đang đóng băng (`ownerHidden`): banner "Bạn đã gỡ khoá học này khỏi danh sách" + nút "Hiện lại" (`unhide`), ẩn nút sửa.
  - Chủ: menu xoá có "Gỡ khỏi danh sách của tôi" (`hide`) và "Xoá hẳn khoá học" (xác nhận nêu "{n} người đang học sẽ mất quyền truy cập").
  - Share panel: chọn bạn bè (từ API friends hiện có, ẩn người đã là thành viên), bật link / sao chép / tạo link mới / tắt link, danh sách thành viên + nút gỡ.
  - `/share/[token]`: gọi `join` khi mở → chuyển `/courses/{courseId}`; 404 → "Link không còn hiệu lực".
  - Chi tiết khoá trả 404 khi đang có trong cache với `access:'VIEWER'` → "Khoá học đã bị chủ sở hữu xoá hoặc bạn không còn quyền truy cập".
  - Chuông: số chưa đọc, refetch khi focus cửa sổ và mỗi 60 s; trang `/notifications` + "Đánh dấu đã đọc tất cả".

- [ ] **Step 1: Test** — VIEWER không render nút "Tải tài liệu", "Sinh bài học", "Xoá"; chủ thấy 2 lựa chọn xoá; `/share/[token]` gọi join và điều hướng; 404 hiện "Link không còn hiệu lực"; chuông hiện số `unread`.
- [ ] **Step 2: Chạy** `npm test -w apps/web` → FAIL. **Step 3: Cài đặt.** **Step 4:** PASS + `npm run lint -w apps/web` + typecheck 0 lỗi.
- [ ] **Step 5: Commit** — `feat(web): chia sẻ khoá học và hộp thông báo`.

---

### Task 7: Mobile

**Files:**

- Create: `apps/mobile/src/features/sharing/` (`sharing-api.ts`, `share-sheet.tsx`, `members-list.tsx`), `apps/mobile/src/features/notifications/` (`notifications-api.ts`, `notification-bell.tsx`, `push-registration.ts`), `apps/mobile/src/app/share/[token].tsx`, `apps/mobile/src/app/notifications.tsx`
- Modify: `apps/mobile/src/lib/deep-link.ts` (+ `share/<token>`), `apps/mobile/app.config.js` (intent filter thêm `pathPrefix: '/share/'`), `apps/mobile/src/app/course/[courseId]/index.tsx` (thay nút Chia sẻ của PR #37 bằng mở share sheet; chế độ VIEWER; menu xoá), `apps/mobile/src/app/deck/[deckId].tsx` (bỏ nút Chia sẻ), `apps/mobile/src/app/(tabs)/courses.tsx` (nhãn), `apps/mobile/src/app/(tabs)/index.tsx` (chuông cạnh icon tài khoản), `apps/mobile/src/features/auth/auth-context.tsx` (gỡ push token khi đăng xuất), `apps/mobile/src/lib/testing/core.js` (mock mọi route Task 2–4, Task 3)
- Test: `src/lib/__tests__/deep-link.test.ts`, `src/lib/__tests__/testing-mode.test.ts`, `src/features/sharing/__tests__/*.test.tsx`, `src/features/notifications/__tests__/push-registration.test.ts`

**Interfaces:**

- Consumes: như Task 6. Phụ thuộc PR #37 đã merge (`contentPath`, `holdLink`/`releaseLink`).
- Produces:
  - `contentPath('https://host/share/AbC_123…')` → `'/share/AbC_123…'`; token không khớp `shareTokenParamSchema` → `null`.
  - `registerPushToken(): Promise<void>` — bỏ qua khi `Constants.executionEnvironment === 'storeClient'` (Expo Go) hoặc testing; xin quyền, `getExpoPushTokenAsync({ projectId })`, `POST /push-tokens`. Gọi một lần sau khi `authed` chuyển true.
  - Bấm push: listener `addNotificationResponseReceivedListener` → `router.navigate(data.url)`.
  - Hành vi UI giống Task 6.

- [ ] **Step 1: Test** — `contentPath` cho `/share/<token>` (https, `learn://`, `exp://…/--/`) và token xấu; `registerPushToken` không gọi API trong Expo Go/Testing; VIEWER không render nút sửa; mock Testing: owner chia sẻ link → user giả join → `/workspace` có `access:'VIEWER'`.
- [ ] **Step 2: Chạy** `npm test -w apps/mobile` → FAIL. **Step 3: Cài đặt.** **Step 4:** PASS + lint + typecheck 0 lỗi.
- [ ] **Step 5: Commit** — `feat(mobile): chia sẻ khoá học, thông báo và push`.

---

### Task 8: Kiểm thử tay trên APK + server

**Files:** không sửa code; ghi kết quả vào `docs/progress/session-log.md`.

- [ ] **Step 1:** Deploy API + worker + web lên server staging; build APK (`mobile-apk.yml`) với `EXPO_PUBLIC_API_URL` của server.
- [ ] **Step 2:** Hai tài khoản trên hai máy (emulator + điện thoại Android), là bạn bè. A chia sẻ khoá cho B → B nhận push khi app tắt, bấm push mở đúng khoá; B chỉ thấy nút học.
- [ ] **Step 3:** A tạo link, gửi cho C (web) → C mở link, khoá xuất hiện trong danh sách; A tạo link mới → link cũ báo không hiệu lực với D.
- [ ] **Step 4:** A đóng băng → B, C vẫn học; A mở lại link cũ → khoá hiện lại. A xoá hẳn → B nhận push + thông báo; C (web) thấy thông báo; B đang mở khoá → màn "đã bị xoá".
- [ ] **Step 5:** iOS (Expo Go): luồng chia sẻ + hộp thông báo chạy, không có push.

---

## Chia việc gợi ý

| Thứ tự | Task           | Có thể làm song song                                      |
| ------ | -------------- | --------------------------------------------------------- |
| 1      | Task 1         | — (mọi task khác phụ thuộc)                               |
| 2      | Task 2, Task 3 | song song (khác thư mục)                                  |
| 3      | Task 4, Task 5 | song song sau khi Task 3 xong                             |
| 4      | Task 6, Task 7 | song song sau Task 4 (có thể bắt đầu UI với mock sớm hơn) |
| 5      | Task 8         | cuối                                                      |
