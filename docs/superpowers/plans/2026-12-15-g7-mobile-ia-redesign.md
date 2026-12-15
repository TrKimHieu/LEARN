# G7 Mobile IA Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chuyển app mobile sang 4 tab Học · Ôn · Thẻ · Tôi, đưa "thêm tài liệu" về ≤ 2 chạm, tạo khoá bắt đầu từ tệp, bỏ Pomodoro/Bạn học/tab Tạo/danh sách khoá/TodayView.

**Architecture:** Chỉ đổi `apps/mobile`. Không đổi API hay contracts. Dùng lại hook và component G1–G6. Logic mới viết thành hàm thuần có test (`stripExt`, `reviewChain`, `nextReviewHref`). Màn hình chỉ ghép các mảnh có sẵn.

**Tech Stack:** Expo Router, React Native, TanStack Query, jest + react-test-renderer.

**Spec:** `docs/superpowers/specs/2026-12-15-g7-mobile-ia-redesign-design.md` (nền: `2026-12-15-mobile-feature-inventory.md`)

## Global Constraints

- Chỉ dùng màu `primary`/`primaryEdge`/`brandSoft` và màu trung tính. `ok`/`bad` chỉ dùng cho phản hồi đáp án.
- Không đổi `packages/contracts` và `apps/api`.
- Không chép nhận diện Duolingo. Chỉ tham khảo bố cục.
- Mỗi task phải qua gate, chạy trong `apps/mobile`: `npx jest`, `npx tsc --noEmit`, `npx expo lint` (0 lỗi). Chỉ chạy prettier trên file đã sửa. **Không** chạy `prettier --write src`.
- Jest mock theo mẫu G6: `@/components/ui/icon`, `@/theme/theme` (`usePalette` → `tokens.light`), `react-native-safe-area-context`, `@/components/markdown`, `expo-router`.
- Mỗi PR một nhánh xếp chồng: `feat/g7-pr1` … `feat/g7-pr5`, tách từ `main`. Push và mở PR. **Không merge** khi người dùng chưa duyệt.
- Commit message không có dòng attribution.

## Review Focus

1. **Import lỗi sau khi đã tạo khoá, rồi người dùng bấm gửi lại.** Kỳ vọng: không tạo khoá thứ hai. Test ở Task 3.
2. **Ôn ngay khi một phần có 0 mục** (ví dụ không có lỗi sai). Kỳ vọng: bỏ qua phần đó, không mở màn rỗng. Test ở Task 5.
3. **Bảng đổi khoá khi chưa có khoá đang học** (`activeId` null). Kỳ vọng: ẩn nút "+ Thêm tài liệu", chỉ còn "Tạo khoá mới". Test ở Task 4.
4. **Tên tệp không có đuôi, hoặc có nhiều dấu chấm** (`a.b.pdf`, `notes`, `.pdf`). Kỳ vọng: lần lượt ra `a.b`, `notes`, và chuỗi rỗng; tên rỗng không cho gửi. Test ở Task 3.
5. **Deep link cũ `/focus`, `/friends`, `/courses`.** Kỳ vọng: rơi vào `+not-found` có nút về tab Học, không crash. Test ở Task 1.

---

## PR 1 — `feat/g7-pr1`: 4 tab và xoá màn thừa

### Task 1: Thanh tab 4 mục, xoá Tạo/Danh sách khoá/Pomodoro/Bạn học

**Files:**

- Modify: `src/app/(tabs)/_layout.tsx`
  - Tabs: `index` (Học), `practice` (Ôn), `decks` (Thẻ), `progress` (Tôi).
  - Bỏ nhánh `create`, bỏ import `CreateSheet`.
- Delete:
  - `src/app/(tabs)/create.tsx`, `src/app/(tabs)/courses.tsx`
  - `src/features/navigation/create-sheet.tsx`
  - `src/app/focus.tsx`, `src/app/friends.tsx`
  - `src/features/focus/`, `src/features/friends/`, cùng test của chúng
- Modify: `src/app/_layout.tsx`. Bỏ `Stack.Screen` `friends` và `focus`.
- Modify: `src/lib/routes.ts`. Bỏ `focus` và `friends`.
- Modify: `src/app/course/[courseId]/lesson/[lessonId]/index.tsx`. Bỏ nút Pomodoro (≈ dòng 347).
- Modify: `src/features/me/me-card.tsx`. Bỏ 2 dòng LINKS Pomodoro và Bạn học.
- Modify: `src/features/home/components/course-switcher.tsx`. Nút "Tất cả khóa học" tạm dẫn tới `routes.newCourse`; Task 4 sẽ thay.
- Modify: `src/app/+not-found.tsx`. Có nút "Về trang Học" → `router.replace('/(tabs)')`.
- Test: `src/app/__tests__/not-found.test.tsx`, `src/features/me/__tests__/me-card.test.tsx`

**Interfaces:**

- Produces: `routes` không còn `focus` và `friends`. `tsc` sẽ báo mọi chỗ còn dùng.

- [ ] **Step 1: Viết test hỏng.**
  - `me-card.test.tsx` thêm `it('không còn Pomodoro và Bạn học')`: `expect(tree.root.findAll(n => n.props.children === 'Pomodoro')).toHaveLength(0)`; tương tự với `'Bạn học'`.
  - `not-found.test.tsx`: `it('nút Về trang Học gọi router.replace("/(tabs)")')`.
- [ ] **Step 2:** Chạy `npx jest me-card not-found`. Kỳ vọng: FAIL.
- [ ] **Step 3:** Xoá và sửa theo danh sách Files. `npx tsc --noEmit` liệt kê chỗ còn tham chiếu thì sửa nốt.
  - `today-view.tsx` vẫn còn đến Task 2, nhưng xoá luôn 2 nút Pomodoro và "Khoá học" trong đó.
- [ ] **Step 4:** Chạy gate đầy đủ. Kỳ vọng: PASS, lint 0 lỗi.
- [ ] **Step 5:** Commit `feat(mobile): 4 tab Học/Ôn/Thẻ/Tôi, bỏ Pomodoro, bạn học, tab Tạo`. Push, mở PR base `main`.

---

## PR 2 — `feat/g7-pr2`: Học, đổi khoá, tạo khoá

### Task 2: Tab Học — banner unit, màn trống, bỏ TodayView

**Files:**

- Create: `src/features/home/components/unit-banner.tsx`
- Modify: `src/features/home/components/learn-home.tsx`
- Delete: `src/features/home/components/today-view.tsx` và test của nó
- Modify: `src/features/learning/path/path-logic.ts`
- Test:
  - `src/features/learning/path/__tests__/path-logic.test.ts`
  - `src/features/home/__tests__/learn-home.test.tsx`

**Interfaces:**

- Consumes: `nextLessonId(path)`, `useCoursePath`, `UnitHeader` (G6).
- Produces:
  - `bannerUnit(path: CoursePath): { unitIndex: number; title: string; lessonIndex: number; lessonCount: number } | null`. Unit chứa `nextLessonId`; nếu không có thì unit đầu.
  - `UnitBanner({ unit, onGuide }: { unit: NonNullable<ReturnType<typeof bannerUnit>>; onGuide: () => void })`.

- [ ] **Step 1: Viết test hỏng.**
  - `bannerUnit` trả `{unitIndex:1, lessonIndex:2, lessonCount:3}` khi bài kế tiếp là bài thứ 2 của unit thứ hai (đếm từ 1).
  - Path rỗng thì trả `null`.
  - `learn-home`: danh sách khoá rỗng → render text "Bắt đầu bằng một tài liệu bạn đang cần học" và nút "Chọn tài liệu" gọi `router.push(routes.newCourse)`.
  - `learn-home`: `path.error` 404 → render `ErrorState` có nút "Thử lại", **không** render TodayView.
- [ ] **Step 2:** Chạy `npx jest path-logic learn-home`. Kỳ vọng: FAIL.
- [ ] **Step 3: Cài đặt.**
  - `UnitBanner`: nền `primary`, viền dưới 4px `primaryEdge`, nhãn "Chương n · Bài x/y", IconButton bí kíp label "Bí kíp".
  - Đặt `UnitBanner` dưới thanh chỉ số của LearnHome.
  - Thay nhánh `fallback`:
    - không có khoá → màn trống;
    - lỗi → `ErrorState`;
    - `useReminderSync(t, true)` luôn bật.
  - Xoá TodayView và mọi tham chiếu, sửa comment trong `use-reminder-sync.ts`.
- [ ] **Step 4:** Chạy gate. Kỳ vọng: PASS.
- [ ] **Step 5:** Commit `feat(mobile): banner unit và màn trống tab Học, bỏ TodayView`.

### Task 3: Tạo khoá từ tệp (`useImport` nhận khoá tạo muộn)

**Files:**

- Modify: `src/features/import/import-api.ts`. `useImportText()` bỏ tham số; biến của mutation thành `{ courseId: string; input: ImportTextDocumentInput }`; invalidate theo `courseId` của biến.
- Modify: `src/features/import/use-import.ts`.
- Create: `src/features/import/strip-ext.ts`.
- Modify: `src/app/course/new.tsx`. Làm lại theo §5.3 của spec.
- Test:
  - `src/features/import/__tests__/strip-ext.test.ts`
  - `src/features/import/__tests__/use-import.test.tsx` (sửa test cũ nếu có)
  - `src/app/__tests__/course-new.test.tsx`

**Interfaces:**

- Produces:
  - `stripExt(filename: string): string`. Bỏ đoạn `.xxx` cuối cùng rồi trim.
  - `type ImportTarget = string | { create: (title: string) => Promise<string> }`.
  - `useImport(target: ImportTarget)`. Giữ nguyên kiểu trả về cũ, thêm `courseId: string | null` (khoá đã tạo hoặc khoá được truyền vào).
  - Mọi chỗ gọi `useImport(courseId)` cũ vẫn chạy được, vì `string` là một `ImportTarget`.

- [ ] **Step 1: Viết test hỏng.**

```ts
expect(stripExt('sinh-hoc.pdf')).toBe('sinh-hoc');
expect(stripExt('a.b.pdf')).toBe('a.b');
expect(stripExt('notes')).toBe('notes');
expect(stripExt('.pdf')).toBe('');
```

- `use-import`: target `{create}`, lần gửi đầu `importText` reject, lần sau resolve → `create` được gọi **đúng 1 lần** với `'sinh-hoc'`; lần gửi thứ hai dùng cùng `courseId`.
- `use-import`: `create` reject → `phase` quay về `'review'`, `error` khác null, `importText` không được gọi.
- `course-new`: sau khi gửi xong → `patchPrefs.mutate({ activeCourseId: <id mới> })` rồi `router.replace('/(tabs)')`.
- [ ] **Step 2:** Chạy `npx jest strip-ext use-import course-new`. Kỳ vọng: FAIL.
- [ ] **Step 3: Cài đặt.**
  - Trong `send`: `const id = typeof target === 'string' ? target : (createdRef.current ??= await target.create(stripExt(filename)))`, đặt trong try hiện có.
  - Hàm `create` truyền từ `course/new.tsx` là `(title) => createCourse.mutateAsync({ title }).then(c => c.id)`.
  - Ô "Tên tệp" ở bước review đổi nhãn thành "Tên khoá" khi target là object, và hiện `stripExt(filename)`.
    - Quyết định: tên tài liệu gửi lên vẫn là `filename` gốc. Tên khoá lấy từ một state `title` riêng, khởi tạo bằng `stripExt(filename)`. Thêm `title` và `setTitle` vào giá trị trả về khi target là object.
  - Tên khoá rỗng thì `canSend` là false.
  - Kiểm lại tên field khoá đang học trong `UserPrefs` của contracts trước khi viết `patchPrefs`.
- [ ] **Step 4:** Chạy gate. Kỳ vọng: PASS.
- [ ] **Step 5:** Commit `feat(mobile): tạo khoá bắt đầu từ tệp`.

### Task 4: Bảng đổi khoá đầy đủ

**Files:**

- Modify: `src/features/home/components/course-switcher.tsx`
- Test: `src/features/home/__tests__/course-switcher.test.tsx`

**Interfaces:**

- Consumes: `useImport(activeId)` (Task 3), `routes.course(id)`, `routes.newCourse`.
- Produces: `CourseSwitcher({ open, onClose, courses, activeId, onPick })`. Props giữ như G6; bỏ giới hạn 5 khoá.

- [ ] **Step 1: Viết test hỏng.**
  - Render đủ 7 khoá khi truyền 7.
  - Nút "Thêm tài liệu vào <title>" gọi `start()` của `useImport` (mock) với `activeId`.
  - `activeId` null → không có nút thêm tài liệu, chỉ có "Tạo khoá mới từ tài liệu".
  - Nút ⋯ (label "Quản lý <title>") → `router.push(routes.course(id))`.
- [ ] **Step 2:** Chạy `npx jest course-switcher`. Kỳ vọng: FAIL.
- [ ] **Step 3: Cài đặt.**
  - Đóng sheet khi bắt đầu import.
  - Tiến độ import hiện ở `UnitBanner`: chuyển trạng thái qua prop `importing?: string` (nhãn phase).
  - Dùng `DocumentUpload` hiện có nếu nó gói `useImport` gọn hơn; quyết định ghi vào ledger.
- [ ] **Step 4:** Chạy gate. Kỳ vọng: PASS.
- [ ] **Step 5:** Commit. Push, mở PR base `feat/g7-pr1`.

---

## PR 3 — `feat/g7-pr3`: Tab Ôn với "Ôn ngay"

### Task 5: Chuỗi Ôn ngay

**Files:**

- Create: `src/features/reviews/review-chain.ts`
- Modify: `src/app/(tabs)/practice.tsx`, `src/app/mistakes.tsx`, `src/app/review.tsx`, `src/app/deck-review.tsx`
- Test:
  - `src/features/reviews/__tests__/review-chain.test.ts`
  - `src/app/__tests__/practice.test.tsx`

**Interfaces:**

- Produces:
  - `type ReviewStep = 'mistakes' | 'due' | 'cards'`.
  - `reviewChain(c: { mistakes: number; due: number; cards: number }): ReviewStep[]`. Giữ thứ tự mistakes → due → cards, bỏ bước có số 0.
  - `stepHref(step: ReviewStep, rest: ReviewStep[]): Href`. Trả `{ pathname: '/mistakes' | '/review' | '/deck-review', params: rest.length ? { then: rest.join(',') } : {} }`.
  - `nextReviewHref(then?: string): Href | null`. Tách `then` và trả `stepHref` của bước đầu, hoặc `null`.

- [ ] **Step 1: Viết test hỏng.**

```ts
expect(reviewChain({ mistakes: 0, due: 3, cards: 2 })).toEqual(['due', 'cards']);
expect(reviewChain({ mistakes: 0, due: 0, cards: 0 })).toEqual([]);
expect(nextReviewHref('cards')).toEqual({ pathname: '/deck-review', params: {} });
expect(nextReviewHref(undefined)).toBeNull();
```

- `practice`: thẻ lớn hiện "Hôm nay cần ôn 11 mục" với (6, 3, 2). Nút "Ôn ngay" → `router.push(stepHref('mistakes', ['due', 'cards']))`.
- `practice`: tổng = 0 → "Hôm nay bạn ôn xong rồi" và nút "Học bài tiếp".
- [ ] **Step 2:** Chạy `npx jest review-chain practice`. Kỳ vọng: FAIL.
- [ ] **Step 3: Cài đặt.**
  - Ba màn đích đọc `useLocalSearchParams().then`. Khi phiên kết thúc (màn kết quả, nút xong): có `nextReviewHref(then)` thì `router.replace` tới đó, không có thì `router.back()`.
  - Nhãn nút kết thúc khi còn bước sau: "Tiếp tục ôn".
  - Số liệu:
    - `useMistakes()` → `items.length`;
    - `useTodayPlan()` → `questionsDue`;
    - `useDueCardCount()`.
- [ ] **Step 4:** Chạy gate. Kỳ vọng: PASS.
- [ ] **Step 5:** Commit. Push, mở PR base `feat/g7-pr2`.

---

## PR 4 — `feat/g7-pr4`: Tab Thẻ

### Task 6: Thẻ không form, nút +, dòng nhắc thẻ nháp

**Files:**

- Modify: `src/app/(tabs)/decks.tsx`
- Create: `src/features/flashcards/components/new-deck-sheet.tsx`
- Test: `src/app/__tests__/decks.test.tsx`

**Interfaces:**

- Consumes:
  - `Sheet` (G6);
  - `useCreateDeck`, `useDecks`, `useDueCardCount`;
  - `useDrafts()` (đếm thẻ nháp);
  - `CourseChips`.
- Produces: `NewDeckSheet({ open, onClose })`. Ô tên, `CourseChips`, nút "Tạo bộ thẻ". Tạo xong thì đóng và `router.push(routes.deck(id))`.

- [ ] **Step 1: Viết test hỏng.**
  - Mở tab → không có `Field` label "Tên bộ thẻ".
  - Nút + (label "Thêm") mở menu có "Bộ thẻ mới" và "Sinh thẻ bằng AI".
  - `useDrafts` trả 18 → có text "18 thẻ AI đang chờ duyệt", bấm vào → `routes.drafts()`.
  - Không có bộ thẻ nào → có nút "Sinh thẻ bằng AI" và link "Tự tạo bộ thẻ".
- [ ] **Step 2:** Chạy `npx jest decks`. Kỳ vọng: FAIL.
- [ ] **Step 3:** Cài đặt theo §5.5 của spec. Form cũ chuyển vào `NewDeckSheet`, giữ lỗi `errorText` cũ.
- [ ] **Step 4:** Chạy gate. Kỳ vọng: PASS.
- [ ] **Step 5:** Commit. Push, mở PR base `feat/g7-pr3`.

---

## PR 5 — `feat/g7-pr5`: Tôi và Quản lý khoá

### Task 7: Tab Tôi

**Files:**

- Modify: `src/app/(tabs)/progress.tsx`, `src/features/me/me-card.tsx`
- Test: `src/features/me/__tests__/me-card.test.tsx`

- [ ] **Step 1: Viết test hỏng.**
  - Thứ tự text: tên người dùng xuất hiện trước "Mục tiêu mỗi ngày".
  - Có dòng "Tiến độ theo khoá" mở danh sách khoá.
  - Lịch sử làm bài không còn render trực tiếp trên tab.
- [ ] **Step 2:** Chạy `npx jest me-card`. Kỳ vọng: FAIL.
- [ ] **Step 3: Cài đặt.**
  - Hồ sơ dùng `useAuth().user.displayName`; gói lấy từ `useSubscription`, kèm "Nâng cấp ›" → `routes.pricing`.
  - "Tiến độ theo khoá" mở một Sheet chứa nội dung `progress` cũ (theo khoá + lịch sử).
- [ ] **Step 4:** Chạy gate. Kỳ vọng: PASS.
- [ ] **Step 5:** Commit.

### Task 8: Quản lý khoá

**Files:**

- Modify: `src/app/course/[courseId]/index.tsx`
- Test: `src/app/__tests__/course-manage.test.tsx`

- [ ] **Step 1: Viết test hỏng.**
  - Không render "Lộ trình bài học".
  - Danh sách tài liệu mở sẵn, có nút "Thêm tài liệu".
  - Nút "Học khoá này" → `patchPrefs.mutate({ activeCourseId })` (cùng tên field đã xác minh ở Task 3) rồi `router.navigate('/(tabs)')`.
  - Các nút Xoá hẳn / Gỡ / Báo cáo nằm sau tiêu đề "Vùng nguy hiểm".
- [ ] **Step 2:** Chạy `npx jest course-manage`. Kỳ vọng: FAIL.
- [ ] **Step 3:** Cài đặt theo §5.7 của spec. Bỏ phần lộ trình và các hook chỉ phục vụ nó (`useLessons`, …) nếu không còn dùng.
- [ ] **Step 4:** Chạy gate. Kỳ vọng: PASS.
- [ ] **Step 5:** Commit. Push, mở PR base `feat/g7-pr4`.

---

## Kết thúc

- Review toàn nhánh từ `main` tới `feat/g7-pr5` bằng một reviewer opus mới, dùng mục Review Focus ở trên.
- Chạy app trên emulator bằng Expo Go, backend thật; người dùng tự đăng nhập. Chụp 4 tab ở giao diện sáng và tối.
