# Mobile UX Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App mobile có 6 tab, mỗi màn một nút chính, việc hiếm nằm trong `⋯`.

**Architecture:** Chỉ đổi điều hướng và giao diện trong `apps/mobile`. Dùng lại hook API, `Sheet`, `Segmented`, `Card`, `ProfileCard` đã có. Không đổi API, không thêm dependency.

**Tech Stack:** Expo Router, React Native, TanStack Query, Jest + react-test-renderer, Maestro.

**Spec:** `docs/superpowers/specs/2026-12-21-mobile-ux-redesign-design.md`

## Global Constraints

- Thanh tab đúng thứ tự: **Học · Khoá · Ôn · Thẻ · Tiến độ · Tôi**, luôn có nhãn chữ.
- Vùng chạm ≥ 44dp. Nút chỉ có icon phải có `label`.
- Mỗi màn một nút chính. Ẩn, xoá, rời khoá, xoá thẻ/bộ/bài vẫn qua `confirmAction` với đúng câu chữ hiện có.
- Chữ giao diện tiếng Việt, viết "Khoá" như code hiện tại.
- Không đổi file trong `apps/api`, `packages/contracts`.
- Đường dẫn bên dưới tính từ `apps/mobile/`. Lệnh chạy trong `apps/mobile/`: `npm test -- <đường dẫn>` và `npm run typecheck`. Mỗi task kết thúc bằng cả hai lệnh đều PASS rồi mới commit.
- Commit theo kiểu repo: `feat(mobile): …`, `fix(mobile): …`. Chỉ `git add` file của task.

## Trước khi bắt đầu

`main` đang có thay đổi chưa commit (import tài liệu, `deep-link.ts`, `_layout.tsx`, 2 file Maestro). Không thuộc kế hoạch này. Hỏi chủ repo commit chúng trước, rồi tạo nhánh `feat/mobile-ux-redesign`. Task 2 sửa `_layout.tsx` nên không được làm khi file còn bẩn.

## Review Focus

1. Máy 360dp, cỡ chữ hệ thống lớn: nhãn 6 tab không được xuống dòng hay đè nhau (Task 1).
2. Link `learn://settings` cũ và thông báo đẩy vẫn mở đúng màn, không ra "không tìm thấy" (Task 2).
3. Đang sinh bài mà đổi mục trong màn khoá: quay lại vẫn thấy tiến trình, không sinh lần hai (Task 3).
4. Đang ở chế độ sắp xếp mà đổi mục hoặc khoá chỉ còn 1 bài: không kẹt mũi tên (Task 3).
5. Mở "Tạo thẻ" với tài liệu chưa trích xong hoặc đã xoá: không gửi job với nguồn sai (Task 6).

## File Structure

| File                                                       | Việc                                          |
| ---------------------------------------------------------- | --------------------------------------------- |
| `src/features/navigation/tabs.ts`                          | 6 tab                                         |
| `src/app/(tabs)/me.tsx`                                    | Mới: tab Tôi                                  |
| `src/app/account.tsx`, `appearance.tsx`, `legal.tsx`       | Mới: màn con của Tôi                          |
| `src/app/history.tsx`                                      | Mới: toàn bộ lịch sử làm bài                  |
| `src/features/auth/use-end-session.ts`                     | Mới: đăng xuất an toàn, tách từ `ProfileCard` |
| `src/features/learning/components/history-list.tsx`        | Mới: tách từ `progress.tsx`                   |
| `src/app/me.tsx`, `src/features/me/me-card.tsx` (`MeCard`) | Xoá; `StreakGoal` giữ lại                     |

---

### Task 1: Tab Khoá và bảng đổi khoá gọn

**Files:**

- Modify: `src/features/navigation/tabs.ts`, `src/app/(tabs)/_layout.tsx`, `src/features/home/components/course-switcher.tsx`, `src/features/sharing/nearby-share.tsx:225`, `.maestro/01-login-tabs.yaml`, `.maestro/05-switch-account.yaml`
- Test: `src/features/navigation/__tests__/tabs.test.ts`, `src/features/home/__tests__/course-switcher.test.tsx`

**Interfaces:**

- Produces: `TABS` gồm `index, courses, practice, decks, progress` (Task 2 thêm `me`); `HIDDEN_TABS = []`. Tab `courses`: `title: 'Khoá'`, `icon: 'book'`.

- [ ] **Step 1: Sửa test cho fail**

```ts
expect(TABS.map((t) => [t.name, t.title])).toEqual([
  ['index', 'Học'],
  ['courses', 'Khoá'],
  ['practice', 'Ôn'],
  ['decks', 'Thẻ'],
  ['progress', 'Tiến độ'],
]);
expect(HIDDEN_TABS).toEqual([]);
```

Trong `course-switcher.test.tsx`: bỏ test "nút quản lý", thêm:

```ts
it('chỉ đổi khoá và thêm tài liệu', () => {
  const l = labels(render('c1'));
  expect(l).toContain('Thêm tài liệu vào Khoá 1');
  expect(l.some((x) => x.startsWith('Quản lý'))).toBe(false);
  expect(l).not.toContain('Tạo khoá mới từ tài liệu');
  expect(l).not.toContain('Nhận khoá chia sẻ');
});
```

- [ ] **Step 2:** `npm test -- navigation course-switcher` → FAIL.
- [ ] **Step 3:** Sửa `tabs.ts`; bỏ bánh răng, "Tạo khoá mới", "Nhận khoá chia sẻ" khỏi `CourseSwitcher`. Trong `(tabs)/_layout.tsx`, `Txt` nhãn tab thêm `numberOfLines={1}` và `maxFontSizeMultiplier={1.2}` (nếu `Txt` chưa chuyển tiếp prop này thì chuyển tiếp). Câu ở `nearby-share.tsx` thành `mở tab Khoá, bấm “Nhận chia sẻ”`. Maestro: `tapOn: "Khoá học"` → `tapOn: "Khoá"`.
- [ ] **Step 4:** `npm test -- navigation course-switcher courses-tab && npm run typecheck` → PASS.
- [ ] **Step 5:** Commit `feat(mobile): hiện tab Khoá, bảng đổi khoá chỉ còn đổi và thêm tài liệu`.

### Task 2: Tab Tôi

**Files:**

- Create: `src/app/(tabs)/me.tsx`, `src/app/account.tsx`, `src/app/appearance.tsx`, `src/app/legal.tsx`, `src/features/auth/use-end-session.ts`
- Modify: `src/app/settings.tsx`, `src/app/_layout.tsx`, `src/lib/routes.ts`, `src/features/navigation/tabs.ts`, `src/features/auth/components/profile-card.tsx`, `src/features/home/components/learn-home.tsx`, `.maestro/05-switch-account.yaml`
- Delete: `src/app/me.tsx`, `MeCard` trong `src/features/me/me-card.tsx`
- Test: `src/app/__tests__/me-tab.test.tsx` (mới), `src/features/me/__tests__/me-card.test.tsx`, `tabs.test.ts`, `src/lib/__tests__/deep-link-flow.test.tsx`

**Interfaces:**

- Produces: `useEndSession(): (end: () => Promise<void>) => Promise<void>` (chuyển nguyên `endSession` đang ở `ProfileCard`, giữ `mayLogout` và hộp xác nhận). `routes.account = '/account'`, `routes.appearance = '/appearance'`, `routes.legal = '/legal'`, `routes.me = '/me'` (giữ). Tab cuối: `{ name: 'me', title: 'Tôi', icon: 'user' }`.

Hàng trên tab Tôi, theo thứ tự: tên + email (chỉ xem) · `Thông báo` (kèm số chưa đọc từ `useNotifications`) · `Tài khoản và bảo mật` · `ReminderToggle` · `Giao diện` · `Dung lượng` · `Gói dịch vụ · <Free|Pro|Team>` · `Điều khoản và quyền riêng tư` · `Quản trị` (chỉ `ADMIN`) · nút `Đăng xuất` · dòng phiên bản (chuyển từ `settings.tsx`).

`/account`: `ProfileCard` (đổi tên), `Đổi mật khẩu`, `Đăng xuất mọi thiết bị`, `Xoá tài khoản`. `ProfileCard` bỏ hai nút đăng xuất. `/appearance`: `ThemePicker`. `/legal`: hai link `/privacy`, `/terms`.

- [ ] **Step 1: Viết `me-tab.test.tsx`** (mock như `me-card.test.tsx`)

```ts
it('các mục mở đúng màn', () => {
  const r = render();
  for (const [label, href] of [
    ['Thông báo', '/notifications'], ['Tài khoản và bảo mật', '/account'],
    ['Giao diện', '/appearance'], ['Dung lượng', '/storage'],
    ['Gói dịch vụ · Free', '/pricing'], ['Điều khoản và quyền riêng tư', '/legal'],
  ]) {
    press(r, label!);
    expect(mockPush).toHaveBeenLastCalledWith(href);
  }
});
it('Quản trị chỉ hiện với ADMIN', () => { /* USER: 0 nút 'Quản trị'; ADMIN: > 0 */ });
it('Đăng xuất đi qua useEndSession', () => {
  press(render(), 'Đăng xuất');
  expect(mockEndSession).toHaveBeenCalledWith(mockLogout);
});
it('/settings chuyển sang tab Tôi', () => {
  create(<SettingsScreen />);
  expect(mockRedirect).toHaveBeenCalledWith('/me');
});
```

`tabs.test.ts`: thêm `['me', 'Tôi']` vào cuối. `me-card.test.tsx`: bỏ ba test dùng `MeCard`, giữ hai test `StreakGoal`.

- [ ] **Step 2:** `npm test -- me-tab navigation` → FAIL.
- [ ] **Step 3:** Viết các màn. `settings.tsx` chỉ còn `<Redirect href="/me" />`. `_layout.tsx`: bỏ `Stack.Screen name="me"`, thêm `account` (`Tài khoản và bảo mật`), `appearance` (`Giao diện`), `legal` (`Điều khoản`) trong nhóm `guard={authed}`. `learn-home.tsx`: bỏ `IconButton icon="user"`. `deep-link-flow.test.tsx`: thêm `'account', 'appearance', 'legal', '(tabs)/me'` vào `screens`. Maestro 05: `openLink: "learn://settings"` → `tapOn: "Tôi"`.
- [ ] **Step 4:** `npm test && npm run typecheck` → PASS.
- [ ] **Step 5:** Commit `feat(mobile): tab Tôi gộp hồ sơ và cài đặt`.

### Task 3: Màn khoá chia 3 mục

**Files:**

- Modify: `src/app/course/[courseId]/index.tsx`, `src/features/courses/components/course-header.tsx`, `src/features/learning/components/course-lessons.tsx`, `src/components/ui/icon.tsx`, `.maestro/06-course-delete-dialog.yaml`
- Test: `src/app/__tests__/course-manage.test.tsx`

**Interfaces:**

- Produces: icon `'more'` (`DotsThreeIcon`, import theo đường dẫn riêng như các icon khác). `CourseLessons` thêm prop `sorting?: boolean`; `onMove` chỉ truyền khi `canEdit && sorting`. `CourseHeader` còn: tiến độ `x/y bài` + thanh, `resume` giữ nguyên; bỏ bìa, ô "Tài liệu", ô "Ngôn ngữ"; tên khoá ở header của Stack.

State màn: `section: 'lessons' | 'documents' | 'share'` (mặc định `'lessons'`), `menuOpen`, `sorting`. Đổi `section` thì `sorting = false`. `activeJobId` giữ ở màn như hiện tại.

- Chủ khoá: `Segmented` nhãn `Mục`, lựa chọn `Bài học`, `Tài liệu`, `Chia sẻ`. "Sinh bài học" và `AiJobProgress` nằm trong `Tài liệu`, dưới danh sách.
- Header phải: `IconButton icon="more" label="Thêm"` mở `Sheet` tiêu đề `Khoá học`: `Sắp xếp bài` / `Xong sắp xếp` (chỉ khi ≥ 2 bài), `Ẩn khoá` hoặc `Hiện lại`, `Xoá khoá học`. Người được chia sẻ: `Rời khoá học`, `Báo cáo vi phạm`; không có `Segmented`.
- Bỏ tiêu đề "Vùng nguy hiểm". Câu trống ở `course-lessons.tsx` đổi "Tải tài liệu lên ở phần bên dưới" thành "Tải tài liệu lên ở mục Tài liệu".

- [ ] **Step 1: Sửa test.** Mock `Stack.Screen` để render `options.headerRight?.()`. Thay test "Vùng nguy hiểm"; test "tài liệu mở sẵn" và "Thêm tài liệu" bấm mục `Tài liệu` trước.

```ts
it('mặc định Bài học; chưa thấy tài liệu', () => {
  render();
  expect(mockDocList).not.toHaveBeenCalled();
});
it('Xoá khoá học nằm trong menu Thêm', () => {
  const r = render();
  expect(texts(r)).not.toContain('Xoá khoá học');
  press(r, 'Thêm');
  expect(texts(r)).toContain('Xoá khoá học');
});
it('đổi mục rồi quay lại vẫn còn job đang chạy', () => {
  // mock GenerateLessonsCard gọi onStarted('j1'); mock AiJobProgress ghi jobId
  // mở Tài liệu -> sinh -> Bài học -> Tài liệu: AiJobProgress nhận 'j1', GenerateLessonsCard không hiện
});
it('Sắp xếp bài tắt khi đổi mục', () => {
  // useLessons trả 2 bài; bật Sắp xếp: CourseLessons nhận sorting=true; qua Tài liệu rồi về: false
});
it('1 bài thì menu không có Sắp xếp', () => {});
```

Viết đủ thân hai test có chú thích và test cuối theo đúng các bước ghi trong đó.

`SharePanel` (`src/features/sharing/share-panel.tsx`): `Gửi link` (hoặc `Bật link chia sẻ` khi chưa có) là nút chính duy nhất. `Chia sẻ gần`, `Ghi vào thẻ NFC`, `Tạo link mới`, `Tắt link` nằm trong khối thu gọn sau nút `Cách khác`, chỉ hiện khi đã có link. Danh sách người học ở dưới. Test mới `src/features/sharing/__tests__/share-panel.test.tsx`:

```ts
it('Cách khác mới hiện Tắt link và Tạo link mới', () => {
  const r = render(); // đã có link
  expect(texts(r)).not.toContain('Tắt link');
  press(r, 'Cách khác');
  expect(texts(r)).toEqual(expect.arrayContaining(['Tạo link mới', 'Tắt link']));
});
```

Thu gọn phải giữ component Bluetooth đang phát được mount (ẩn bằng style, không gỡ), nếu không thì việc phát sẽ dừng.

- [ ] **Step 2:** `npm test -- course-manage share-panel` → FAIL.
- [ ] **Step 3:** Cài đặt như trên. Maestro 06: thay `scrollUntilVisible` bằng `tapOn: "Thêm"`; dòng kiểm cuối mở lại menu rồi `assertVisible: "Xoá khoá học"`.
- [ ] **Step 4:** `npm test -- course && npm run typecheck` → PASS.
- [ ] **Step 5:** Commit `feat(mobile): màn khoá chia Bài học, Tài liệu, Chia sẻ`.

### Task 4: Bài học và luyện tập gọn

**Files:**

- Modify: `src/app/course/[courseId]/lesson/[lessonId]/index.tsx`, `practice.tsx`, `src/features/exercises/components/quick-session.tsx`, `result-view.tsx`
- Test: `src/app/__tests__/lesson-header.test.tsx` (mới), `src/features/exercises/__tests__/quick-session.test.tsx`

**Interfaces:**

- `QuickSession` bỏ nút "Làm kiểu kiểm tra" trong thân; `practice.tsx` đặt nó vào `Sheet` mở từ `IconButton icon="more" label="Thêm"` trên header. Prop `onExamMode` chỉ còn dùng cho `OfflineNotice` (bỏ khỏi `QuickSession`).

Header bài học còn đúng `speaker` và `more`. `Sheet` "Bài học" gồm: `Mục lục` (khi > 1 bước có tên), `Bài trước`, `Bài sau`, `Sửa bài học`, `Xoá bài học`. Thanh đáy còn mũi tên lùi bước và `Tiếp` / `Luyện tập ngay`. `ResultView`: `FeedbackPrompt` xuống dưới danh sách xem lại câu.

- [ ] **Step 1: Viết test**

```ts
it('header chỉ có đọc to và Thêm; thanh đáy không còn nút sang bài', () => {
  const r = render(); // mock useLessons trả 2 bài, bài đang mở là bài 1
  expect(headerLabels(r)).toEqual(['Đọc to bước này', 'Thêm']);
  expect(bodyLabels(r).some((l) => l.startsWith('Bài sau'))).toBe(false);
});
it('Bài sau trong menu thay route', () => {
  press(r, 'Thêm');
  press(r, 'Bài sau');
  expect(mockReplace).toHaveBeenCalledWith(routes.lesson('c1', 'l2'));
});
```

Trong `quick-session.test.tsx`: test chuyển kiểu kiểm tra (nếu có) chuyển sang khẳng định `QuickSession` không còn nhãn `Làm kiểu kiểm tra`.

- [ ] **Step 2:** `npm test -- lesson-header quick-session` → FAIL.
- [ ] **Step 3:** Cài đặt như trên.
- [ ] **Step 4:** `npm test && npm run typecheck` → PASS.
- [ ] **Step 5:** Commit `feat(mobile): bài học và luyện tập bớt nút`.

### Task 5: Màn bộ thẻ

**Files:**

- Modify: `src/app/deck/[deckId].tsx`
- Create: `src/features/flashcards/components/card-sheet.tsx`
- Test: `src/app/__tests__/deck.test.tsx` (mới)

**Interfaces:**

- Produces: `CardSheet({ open, onClose, deckId, card }: { open: boolean; onClose(): void; deckId: string; card: Flashcard | null })`. `card === null` là thêm thẻ (`useCreateCard`); có `card` là sửa (`usePatchCard`), kèm `Chuyển bộ`, `Xoá`. Giữ `sideError`, `counter`, `CARD_LIMITS` và câu xác nhận xoá.

Màn: tiêu đề Stack là tên bộ; dòng `N thẻ · M đến hạn`; nút chính `Ôn bộ này` (khi `dueCount > 0`); mỗi thẻ là một dòng chạm được (mặt trước, mặt sau mờ); nút `Thêm thẻ` (là nút chính khi không có thẻ đến hạn). Header `more` mở `Sheet`: `Đổi tên`, chọn khoá (`CourseChips`), `Xoá bộ thẻ`.

- [ ] **Step 1: Viết test**

```ts
it('không mở sẵn form; Thêm thẻ mở bảng', () => {
  const r = render();
  expect(texts(r)).not.toContain('Mặt trước');
  press(r, 'Thêm thẻ');
  expect(texts(r)).toContain('Mặt trước');
});
it('chạm thẻ mở bảng sửa; Xoá hỏi xác nhận', () => {
  /* confirmAction title 'Xoá thẻ này?' */
});
it('lưu lỗi thì bảng vẫn mở và giữ chữ đã gõ', () => {
  /* createCard.mutateAsync reject */
});
```

- [ ] **Step 2:** `npm test -- __tests__/deck.` → FAIL.
- [ ] **Step 3:** Cài đặt như trên.
- [ ] **Step 4:** `npm test && npm run typecheck` → PASS.
- [ ] **Step 5:** Commit `feat(mobile): màn bộ thẻ thêm và sửa trong bảng trượt`.

### Task 6: Lối tắt tạo thẻ từ bài và tài liệu

**Files:**

- Modify: `src/lib/routes.ts`, `src/app/flashcards-generate.tsx`, `src/features/documents/components/document-list.tsx`, `src/app/course/[courseId]/lesson/[lessonId]/index.tsx`
- Test: `src/app/__tests__/flashcards-generate.test.tsx` (mới), `src/features/documents/__tests__/document-list.test.tsx` (mới)

**Interfaces:**

- Produces: `routes.generateCardsFrom(courseId: string, kind: 'lesson' | 'document', sourceId: string): Href` → `{ pathname: '/flashcards-generate', params: { courseId, kind, sourceId } }`.

Màn sinh thẻ: khởi tạo state từ params; hiện dần: khoá → (chọn xong) nguồn → (chọn xong) số thẻ và nút. `sourceId` không nằm trong danh sách nguồn đã tải thì coi như chưa chọn. `DocumentRow`: cả dòng chạm được, mở `Sheet` tên tệp gồm `Tạo thẻ` (chỉ `EXTRACTED`), `Gắn lại tệp` (khi tệp mất), `Xoá tài liệu`. Menu bài học thêm `Tạo thẻ`.

- [ ] **Step 1: Viết test**

```ts
it('params điền sẵn nguồn', async () => {
  // params { courseId:'c1', kind:'document', sourceId:'d1' }
  await press(r, 'Sinh thẻ bằng AI');
  expect(mockGenerate).toHaveBeenCalledWith({ documentId: 'd1', count: 10 });
});
it('nguồn đã xoá hoặc chưa trích: không có nút sinh', () => {});
it('tài liệu chưa EXTRACTED không có Tạo thẻ', () => {});
```

- [ ] **Step 2:** `npm test -- flashcards-generate document-list` → FAIL.
- [ ] **Step 3:** Cài đặt như trên.
- [ ] **Step 4:** `npm test && npm run typecheck` → PASS.
- [ ] **Step 5:** Commit `feat(mobile): tạo thẻ thẳng từ bài học và tài liệu`.

### Task 7: Lịch sử riêng, sửa chữ sai, xoá file chết

**Files:**

- Create: `src/app/history.tsx`, `src/features/learning/components/history-list.tsx`
- Modify: `src/app/(tabs)/progress.tsx`, `src/app/_layout.tsx`, `src/lib/routes.ts`, `src/features/reviews/components/review-entry.tsx`, `src/features/exercises/components/exercise-session.tsx:880`, `deep-link-flow.test.tsx` (thêm `'history'`), `course-manage.test.tsx` (bỏ mock `document-upload`)
- Delete: `src/features/documents/components/document-upload.tsx`, `src/features/courses/components/course-card.tsx`, `src/features/courses/__tests__/course-card.test.tsx`
- Test: `src/features/learning/__tests__/history-pagination.test.tsx`

**Interfaces:**

- Produces: `HistoryList({ items }: { items: HistoryItem[] })`; `routes.history = '/history'`.

Tiến độ hiện 5 lượt đầu và nút `Xem tất cả` (khi còn hơn). `/history` giữ phân trang "Xem thêm" (`PAGE_SIZE = 10`). `review-entry.tsx`: `${data.dueCount} thẻ đến hạn` → `${data.dueCount} câu hỏi đến hạn`. `exercise-session.tsx`: "xem điểm ở tab Tôi" → "xem điểm ở tab Tiến độ".

- [ ] **Step 1:** Trước khi xoá: `grep -rn "DocumentUpload\|CourseCard\|course-card\|document-upload" src` chỉ ra chính chúng và test. Sửa `history-pagination.test.tsx` để render `HistoryScreen`; thêm test: Tiến độ với 12 lượt chỉ hiện 5 và `Xem tất cả` push `/history`.
- [ ] **Step 2:** `npm test -- history` → FAIL.
- [ ] **Step 3:** Cài đặt như trên.
- [ ] **Step 4:** `npm test && npm run typecheck` → PASS.
- [ ] **Step 5:** Commit `fix(mobile): màn lịch sử, sửa câu chữ sai, bỏ file không dùng`.

### Task 8: Kiểm trên máy

- [ ] **Step 1:** Chạy app trên máy ảo/điện thoại 360dp, cỡ chữ hệ thống lớn nhất. Chụp 6 tab, màn khoá (3 mục + menu), bài học, bộ thẻ, chế độ tối.
- [ ] **Step 2:** `maestro test .maestro` với tài khoản thử → mọi flow PASS. Thiếu thiết bị thì ghi rõ là chưa chạy.
- [ ] **Step 3:** Đối chiếu mục 4 của spec với ảnh; sửa chỗ lệch, commit.
