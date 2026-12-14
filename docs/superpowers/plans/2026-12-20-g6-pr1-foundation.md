# G6 PR 1: Nền tảng giao diện mobile — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** dựng các khối nền cho giao diện mới:

- nút bài trên lộ trình;
- đầu chương;
- chip trạng thái;
- icon mới;
- luật mascot mới;
- thanh tab Học · Ôn tập · Tạo · Thẻ · Tôi.

Các màn cũ vẫn chạy như trước.

**Architecture:**

- Phần quyết định trạng thái là hàm thuần, có test: `src/features/learning/path/node-look.ts`.
- Component chỉ vẽ, đặt trong `src/components/ui`, và chỉ dùng token của `usePalette()`.
- Cấu hình tab tách ra `src/features/navigation/tabs.ts` để test được.
- Tab Ôn tập tạm thời là một màn lối vào, dẫn tới các màn ôn có sẵn. PR 4 sẽ thay màn này.

**Tech Stack:** Expo Router, React Native, phosphor-react-native, jest + react-test-renderer.

**Spec:** `docs/superpowers/specs/2026-12-20-g6-mobile-ui-design.md`

## Global Constraints

- Chỉ dùng `primary` (cùng `brandSoft`, `primaryEdge`) và các màu trung tính. `ok`/`bad` chỉ dùng cho báo đúng/sai. Không dùng `amber`, `cover[]` nhiều màu, gradient hay emoji màu. Không viết mã màu cứng.
- Mỗi trạng thái bài phải có ký hiệu riêng và `accessibilityLabel`, không chỉ dựa vào màu. Vùng chạm tối thiểu 44pt.
- Không đổi đường dẫn nào trong `src/lib/routes.ts`. Giữ tên file tab `index`, `courses`, `create`, `decks`, `progress`.
- Không sửa `packages/contracts`.
- Kiểm tra trong `apps/mobile`: `npx tsc --noEmit`, `npx expo lint`, `npx jest`. Chụp màn hình sáng và tối trên emulator rồi đính kèm vào PR.

## Review Focus

- `strength` nằm đúng ngưỡng 0,8 hoặc 0,5 phải ra đúng mức (task 2 có test).
- `strength` null mà lại là bài kế tiếp: kết quả phải là "kế tiếp", không phải "chưa học" (task 2 có test).
- Tab "Khóa học" bị ẩn nhưng màn `/(tabs)/courses` vẫn mở được từ `today-view` và `review-session` (task 4 có test).
- Chế độ tối: nút bài "mờ" và "nứt" vẫn đủ tương phản. Kiểm thủ công bằng ảnh chụp ở task 5.
- Bật giảm chuyển động: nút bài không có hiệu ứng lún khi bấm. Task 3 dùng lại cơ chế `reduced` của `Button`.

---

### Task 1: Icon mới và luật mascot

**Files:**

- Modify: `apps/mobile/src/components/ui/icon.tsx`. Thêm 4 icon:
  - `snowflake` → `SnowflakeIcon`
  - `bolt` → `LightningIcon`
  - `book` → `BookOpenIcon`
  - `play` → `PlayIcon`

  Import theo cùng kiểu deep import `phosphor-react-native/src/icons/<Name>` như các icon hiện có.

- Modify: `apps/mobile/src/components/mascot/index.tsx`, chỉ sửa comment phạm vi vị trí. Thêm 3 chỗ theo spec mục "Mascot": lộ trình (`idle` / `sleeping`), phản ứng sau khi kiểm tra (`happy` / `confused`), tổng kết bài (`proud` / `celebrate`).
- Không thêm test: thay đổi chỉ là khai báo.

- [ ] **Step 1:** Thêm 4 icon và sửa comment mascot.
- [ ] **Step 2:** Run: `npx tsc --noEmit`. Expected: không có lỗi.
- [ ] **Step 3:** Commit `feat(mobile): icon tuyết/sét/sách/play, nới luật vị trí mascot (G6)`.

### Task 2: Trạng thái nút bài (hàm thuần)

**Files:**

- Create: `apps/mobile/src/features/learning/path/node-look.ts`
- Test: `apps/mobile/src/features/learning/path/__tests__/node-look.test.ts`

**Interfaces:**

- Produces:
  - `type NodeKind = 'mastered' | 'faded' | 'cracked' | 'next' | 'new'`
  - `nodeKind(strength: number | null, isNext: boolean): NodeKind`
  - `nodeLabel(position: number, title: string, kind: NodeKind): string`

- [ ] **Step 1: Viết test**

```ts
expect(nodeKind(0.8, false)).toBe('mastered');
expect(nodeKind(0.79, false)).toBe('faded');
expect(nodeKind(0.5, false)).toBe('faded');
expect(nodeKind(0.49, false)).toBe('cracked');
expect(nodeKind(null, false)).toBe('new');
expect(nodeKind(null, true)).toBe('next');
expect(nodeKind(0.3, true)).toBe('next'); // bài kế tiếp luôn nổi bật
expect(nodeLabel(3, 'Ti thể', 'cracked')).toBe('Bài 3: Ti thể, cần ôn lại');
expect(nodeLabel(1, 'A', 'mastered')).toBe('Bài 1: A, đã thuộc');
expect(nodeLabel(2, 'B', 'faded')).toBe('Bài 2: B, đang mờ dần');
expect(nodeLabel(4, 'C', 'next')).toBe('Bài 4: C, bài tiếp theo');
expect(nodeLabel(5, 'D', 'new')).toBe('Bài 5: D, chưa học');
```

- [ ] **Step 2:** Run `npx jest node-look`. Expected: FAIL, module not found.
- [ ] **Step 3:** Viết code. Ngưỡng 0,8 và 0,5 khớp `MASTERED_STRENGTH` / `CRACKED_STRENGTH` của API. Ghi hằng số cục bộ và để một dòng comment trỏ tới `apps/api/src/core/srs/mastery.ts`.
- [ ] **Step 4:** Run lại test. Expected: PASS.
- [ ] **Step 5:** Commit `feat(mobile): nodeKind/nodeLabel cho nút bài trên lộ trình`.

### Task 3: Component `LessonNode`, `UnitHeader`, `StatChip`

**Files:**

- Create: `apps/mobile/src/components/ui/lesson-node.tsx`, `unit-header.tsx`, `stat-chip.tsx`. Export các component này qua `src/components/ui/index.ts`.
- Test: `apps/mobile/src/components/ui/__tests__/path-blocks.test.tsx`. Mock `@/theme/theme` giống `screen.test.tsx`.

**Interfaces:**

- Consumes: `NodeKind` và `nodeLabel` (task 2), icon `star`, `bolt`, `play`, `book`, `snowflake`, `flame` (task 1).
- Produces:
  - `LessonNode({ kind, position, title, onPress }: { kind: NodeKind; position: number; title: string; onPress: () => void })`
    - Hình tròn 62×58, gờ đáy 6pt (`EDGE` theo kiểu `button.tsx`), có lún khi bấm trừ khi bật giảm chuyển động.
    - `accessibilityRole="button"`, `accessibilityLabel = nodeLabel(...)`.
    - Ký hiệu theo `kind`:

      | kind     | Nền         | Viền                       | Gờ            | Ký hiệu                       |
      | -------- | ----------- | -------------------------- | ------------- | ----------------------------- |
      | mastered | `primary`   | —                          | `primaryEdge` | `star` fill, màu `primaryFg`  |
      | faded    | `brandSoft` | `primary`                  | `primary`     | `star`, màu `primary`         |
      | cracked  | `panel`     | `lineStrong` nét đứt       | `lineStrong`  | `bolt`, màu `fg`              |
      | next     | `primary`   | vòng ngoài 7pt `brandSoft` | `primaryEdge` | `play` fill, màu `primaryFg`  |
      | new      | `track`     | —                          | `lineStrong`  | số `position`, màu `fgSubtle` |

  - `UnitHeader({ title, done, total, status, mastered, onGuidebook, onGenerate })`
    - `status`: `UnitStatus` từ `@learn/contracts`. `onGuidebook` và `onGenerate` là tuỳ chọn.
    - Khi `status === 'READY'` và có bài: nền `primary` có gờ `primaryEdge`, phụ đề "`{done}/{total} bài`". `mastered` thì có thêm icon `star` cạnh tiêu đề. Có `onGuidebook` thì hiện `IconButton` icon `book` với nhãn "Bí kíp chương".
    - Khi `status === 'GENERATING'`: thẻ trung tính (`panel`, viền `line`, gờ `lineStrong`), phụ đề "Đang tạo bài…".
    - Khi `PENDING` hoặc `FAILED`: thẻ trung tính kèm nút "Tạo chương này" gọi `onGenerate`. `FAILED` có phụ đề "Tạo lỗi, thử lại".
  - `StatChip({ icon, value, label, onPress })`
    - `icon`: `IconName`. `value`: `string | number`. `label`: chuỗi cho `accessibilityLabel`. `onPress` tuỳ chọn.
    - Nền `panel`, viền `line`, icon màu `fg`. Không dùng emoji.

- [ ] **Step 1: Viết test** (react-test-renderer, tìm node theo props)

```tsx
// LessonNode
render(<LessonNode kind="cracked" position={3} title="Ti thể" onPress={fn} />)
  → phần tử có accessibilityLabel 'Bài 3: Ti thể, cần ôn lại'; bấm (props.onPress()) gọi fn 1 lần
render(<LessonNode kind="new" position={5} title="D" onPress={fn} />) → có Txt chứa '5'
// UnitHeader
status 'GENERATING' → có text 'Đang tạo bài…', không có text 'Tạo chương này'
status 'PENDING' + onGenerate=fn → có text 'Tạo chương này'; bấm gọi fn
status 'READY', done 4, total 5 → có text '4/5 bài'
// StatChip
<StatChip icon="flame" value={12} label="Chuỗi 12 ngày" /> → accessibilityLabel 'Chuỗi 12 ngày', text '12'
```

- [ ] **Step 2:** Run `npx jest path-blocks`. Expected: FAIL.
- [ ] **Step 3:** Viết 3 component. Dùng `Txt`, `Icon`, `Button`/`IconButton` có sẵn. Lấy `useReducedMotion` theo đúng cách `button.tsx` đang dùng.
- [ ] **Step 4:** Run lại test, rồi `npx tsc --noEmit`. Expected: PASS và không có lỗi.
- [ ] **Step 5:** Commit `feat(mobile): LessonNode, UnitHeader, StatChip (G6)`.

### Task 4: Thanh tab mới và tab Ôn tập tạm

**Files:**

- Create: `apps/mobile/src/features/navigation/tabs.ts`
- Modify: `apps/mobile/src/app/(tabs)/_layout.tsx`: dùng `TABS` từ `tabs.ts`; `courses` thành `Tabs.Screen` có `options={{ href: null }}`. Cập nhật comment đầu file.
- Create: `apps/mobile/src/app/(tabs)/practice.tsx`
- Test: `apps/mobile/src/features/navigation/__tests__/tabs.test.ts`

**Interfaces:**

- Produces:
  - `TABS: { name: string; title: string; icon: IconName }[]`
  - `HIDDEN_TABS: readonly string[]`

- [ ] **Step 1: Viết test**

```ts
expect(TABS.map((t) => [t.name, t.title])).toEqual([
  ['index', 'Học'],
  ['practice', 'Ôn tập'],
  ['create', 'Tạo'],
  ['decks', 'Thẻ'],
  ['progress', 'Tôi'],
]);
expect(HIDDEN_TABS).toEqual(['courses']); // vẫn là route, chỉ ẩn khỏi thanh tab
```

- [ ] **Step 2:** Run `npx jest navigation/__tests__/tabs`. Expected: FAIL.
- [ ] **Step 3:** Viết code.
  - Icon các tab: `home`, `target`, `plus`, `list`, `user`.
  - Badge số thẻ đến hạn vẫn đặt ở tab `decks`.
  - `practice.tsx` dùng `Screen`, `PageHeader` với tiêu đề "Ôn tập", và 2 `Card` bấm được:
    - "Câu hỏi đến hạn" → `router.push(routes.review)`;
    - "Ôn bộ thẻ" → `router.push(routes.deckReview())`.
  - Ghi chú trong code: `// G6 PR 4 thay màn này bằng kho lỗi sai + đến hạn.`
- [ ] **Step 4:** Run lại test, rồi `npx tsc --noEmit` và `npx expo lint`. Expected: PASS, không có lỗi.
- [ ] **Step 5:** Commit `feat(mobile): thanh tab Học · Ôn tập · Tạo · Thẻ · Tôi; ẩn tab Khóa học`.

### Task 5: Kiểm tra toàn bộ và ảnh chụp

- [ ] **Step 1:** Trong `apps/mobile`, run `npx jest`, `npx tsc --noEmit` và `npx expo lint`. Expected: tất cả pass, lint không có error.
- [ ] **Step 2:** Mở app trên emulator (hoặc Expo web), chụp thanh tab và màn Ôn tập ở cả chế độ sáng lẫn tối. Kiểm tra:
  - từ màn Học bấm "Khóa học" vẫn mở được danh sách khoá;
  - tab "Tạo" vẫn mở bảng chọn.

  Nếu không chạy được emulator thì ghi rõ trong PR.

- [ ] **Step 3:** Push nhánh và mở PR. Mô tả PR ghi: component mới chưa được gắn vào màn nào (PR 2 sẽ gắn); tab Ôn tập đang là màn tạm.
