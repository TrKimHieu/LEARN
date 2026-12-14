# G1 — Nền dữ liệu Chương và API lộ trình: kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thêm cấp Chương (`Unit`) và bảng khái niệm (`Concept`) vào dữ liệu, gom mọi khoá cũ vào một chương mặc định, và mở `GET /api/v1/courses/:courseId/path` trả về lộ trình chương → bài kèm tiến độ.

**Architecture:**

- Chỉ thêm vào schema Prisma, không đổi tên gì. Migration SQL viết tay theo mẫu `20261215100000_push_reminders` và tự backfill.
- API ghép lộ trình bằng một hàm thuần `buildCoursePath` để test được mà không cần DB. Service chỉ lấy dữ liệu rồi gọi hàm này.
- Worker vẫn sinh cả khoá như cũ, nhưng gán bài mới vào chương mặc định. G2 mới thay pipeline.

**Tech Stack:** Prisma (Postgres), NestJS, zod (`@learn/contracts`), vitest, BullMQ worker.

**Spec:** `docs/FULL_FEATURE_SPEC.md`, gồm §2 (mô hình dữ liệu), §5 E10 (khoá cũ) và §6 G1.

## Global Constraints

- Chỉ thêm bảng hoặc cột. Không đổi tên, không xoá cột cũ. `Lesson.orderIndex` và `@@unique([courseId, orderIndex])` giữ nguyên.
- `Lesson.unitId` nullable (spec §2: "nullable cho khoá cũ"). Sau backfill, mọi bài chưa xoá đều có `unitId`.
- `UnitStatus` gồm `PENDING | GENERATING | READY | FAILED`. Chương mặc định có `status = READY`, `orderIndex = 0`, `title = 'Chương 1'`.
- Mỗi khoá có tối đa 30 chương (⚙ spec §4 1.1). G1 chỉ tạo 1 chương, chưa cần kiểm.
- Sửa contracts thì chạy `npm run contracts:hash`.
- Chạy `npm run db:generate` trước typecheck.
- Gate: `npm run lint`, `npm run typecheck`, `npm test` ở root.
- Máy dev không có Docker: migration và `*.integration.test.ts` chỉ chạy trên CI.

## Review Focus

1. **Khoá không có bài nào** (đang sinh hoặc sinh lỗi): `path` trả `{ units: [] }` với status 200, không trả 404 hay 500. Test nằm ở Task 3.
2. **Bài có `unitId = null`** (tạo giữa lúc migrate và lúc deploy worker mới): bài vẫn hiện, được gom vào chương có `orderIndex` nhỏ nhất. Nếu khoá không có chương nào thì tạo một chương ảo `id: 'default'`. Test nằm ở Task 3.
3. **Bài đã xoá mềm** (`deletedAt`) không hiện trong lộ trình. Đã có sẵn trong `listForCourse`; Task 3 thêm test cho hàm thuần với đầu vào đã lọc.
4. **Người được chia sẻ** (thành viên khoá) đọc được lộ trình, người ngoài nhận 404. Dùng lại `readableCourse` y như `listSummaries`, không viết kiểm quyền mới.
5. **Thứ tự:** chương sắp theo `orderIndex`; bài trong chương sắp theo `orderInUnit`, bằng nhau thì theo `orderIndex`. Bài cũ backfill có `orderInUnit = orderIndex`. Test nằm ở Task 3.

---

### Task 1: Schema và migration cho Unit, Concept, Lesson.unitId

**Files:**

- Modify: `packages/db/prisma/schema.prisma` (model `Course`, `Lesson`; thêm `Unit`, `UnitStatus`, `Concept`)
- Create: `packages/db/prisma/migrations/20261216100000_units_concepts/migration.sql`

**Interfaces:**

- Produces:
  - Prisma models `Unit { id, courseId, documentId?, orderIndex, title, guidebookMd?, status: UnitStatus, sourceChunkIds: String[], createdAt, updatedAt }` với `@@unique([courseId, orderIndex])`.
  - Unique đó có tên compound `courseId_orderIndex`, Task 4 dùng tên này.
  - `Lesson.unitId String?`, `Lesson.orderInUnit Int @default(0)`, quan hệ `unit Unit? onDelete: SetNull`.
  - `Concept { id, courseId, unitId?, term, termKey, definition, sourceChunkId?, aliases: String[], createdAt }` với `@@unique([courseId, termKey])`. `termKey` là term đã chuẩn hoá, G2 mới điền dữ liệu.
  - Thêm quan hệ ngược `Course.units Unit[]`, `Course.concepts Concept[]`.

- [ ] **Step 1: Sửa `schema.prisma`** theo Interfaces ở trên. Index: `Unit @@index([courseId])`, `Lesson @@index([unitId])`, `Concept @@index([unitId])`. Quan hệ `Unit`/`Concept → Course` dùng `onDelete: Cascade`.
- [ ] **Step 2: Kiểm schema**
      Run: `npx prisma validate --schema packages/db/prisma/schema.prisma`
      Expected: `The schema at ... is valid`
- [ ] **Step 3: Viết `migration.sql`**
  - Phần DDL (CREATE TYPE, CREATE TABLE, ALTER TABLE, index, FK) viết tay giống phong cách `20261215100000_push_reminders`. Có thể lấy bằng `npx prisma migrate diff --from-migrations ... --to-schema-datamodel ... --script` nếu có shadow DB trên CI.
  - Sau DDL, thêm phần backfill:

```sql
-- Backfill (spec E10): mỗi khoá có bài thì có một chương mặc định, gán mọi bài vào đó.
INSERT INTO "Unit" ("id", "courseId", "orderIndex", "title", "status", "sourceChunkIds", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, c."id", 0, 'Chương 1', 'READY', '{}', now(), now()
FROM "Course" c
WHERE EXISTS (SELECT 1 FROM "Lesson" l WHERE l."courseId" = c."id");

UPDATE "Lesson" l SET "unitId" = u."id", "orderInUnit" = l."orderIndex"
FROM "Unit" u WHERE u."courseId" = l."courseId" AND u."orderIndex" = 0 AND l."unitId" IS NULL;
```

- [ ] **Step 4: Sinh client và typecheck**
      Run: `npm run db:generate && npm run typecheck`
      Expected: không có lỗi.
- [ ] **Step 5: Commit**

```bash
git add packages/db/prisma/schema.prisma packages/db/prisma/migrations/20261216100000_units_concepts
git commit -m "feat(db): thêm Unit, Concept, Lesson.unitId và gom khoá cũ vào chương mặc định"
```

### Task 2: Contract cho lộ trình

**Files:**

- Create: `packages/contracts/src/path.ts`
- Modify: `packages/contracts/src/index.ts` (export)
- Test: `packages/contracts/src/__tests__/path.test.ts`

**Interfaces:**

- Consumes: `lessonSummarySchema` (`packages/contracts/src/lesson.ts:28`).
- Produces:
  - `unitStatusSchema = z.enum(['PENDING','GENERATING','READY','FAILED'])`
  - `pathUnitSchema = z.object({ id: z.string(), title: z.string(), orderIndex: z.number().int(), status: unitStatusSchema, guidebookMd: z.string().nullable(), lessons: z.array(lessonSummarySchema), completedCount: z.number().int(), lessonCount: z.number().int() })`
  - `coursePathSchema = z.object({ courseId: z.string(), units: z.array(pathUnitSchema) })`
  - Types: `UnitStatus`, `PathUnit`, `CoursePath`.

- [ ] **Step 1: Viết test lỗi**

```ts
it('coursePathSchema nhận khoá rỗng và chương có bài', () => {
  expect(coursePathSchema.parse({ courseId: 'c', units: [] }).units).toEqual([]);
  const unit = {
    id: 'u',
    title: 'Chương 1',
    orderIndex: 0,
    status: 'READY',
    guidebookMd: null,
    lessons: [],
    completedCount: 0,
    lessonCount: 0,
  };
  expect(coursePathSchema.parse({ courseId: 'c', units: [unit] }).units[0].status).toBe('READY');
  expect(() => pathUnitSchema.parse({ ...unit, status: 'DONE' })).toThrow();
});
```

- [ ] **Step 2: Chạy test, phải fail**
      Run: `npx vitest run packages/contracts/src/__tests__/path.test.ts`
      Expected: FAIL, không tìm thấy module `../path`.
- [ ] **Step 3: Viết `path.ts`** theo Interfaces, rồi export trong `index.ts`.
- [ ] **Step 4: Chạy test và cập nhật hash**
      Run: `npx vitest run packages/contracts/src/__tests__/path.test.ts && npm run contracts:hash`
      Expected: PASS, file hash được cập nhật.
- [ ] **Step 5: Commit**

```bash
git add packages/contracts
git commit -m "feat(contracts): coursePathSchema cho lộ trình chương"
```

### Task 3: API `GET /api/v1/courses/:courseId/path`

**Files:**

- Create: `apps/api/src/domains/learning/application/course-path.ts` (hàm thuần)
- Test: `apps/api/src/domains/learning/application/__tests__/course-path.test.ts`
- Modify:
  - `apps/api/src/domains/learning/infrastructure/repositories/lesson.repository.ts` (thêm `listUnitsForCourse`)
  - `apps/api/src/domains/learning/application/lessons.service.ts` (thêm `coursePath`)
  - `apps/api/src/domains/learning/presentation/learning.controller.ts` (route mới, đặt cạnh `listLessons`)

**Interfaces:**

- Consumes: `CoursePath`, `PathUnit`, `LessonSummary` (Task 2); model `Unit`, field `Lesson.unitId`/`orderInUnit` (Task 1).
- Produces:

```ts
export type PathUnitRow = {
  id: string;
  title: string;
  orderIndex: number;
  status: UnitStatus;
  guidebookMd: string | null;
};
export type PathLessonRow = LessonSummary & { unitId: string | null; orderInUnit: number };
export function buildCoursePath(
  courseId: string,
  units: PathUnitRow[],
  lessons: PathLessonRow[],
): CoursePath;
```

- `LessonRepository.listUnitsForCourse(courseId: string, db?: Db)`: `findMany` theo `courseId`, `orderBy orderIndex asc`, select đúng các trường của `PathUnitRow`.
- `LessonsService.coursePath(userId: string, courseId: string): Promise<CoursePath>`.

- [ ] **Step 1: Viết test lỗi** (`course-path.test.ts`)

```ts
const L = (
  id: string,
  unitId: string | null,
  orderInUnit: number,
  orderIndex = orderInUnit,
  progressStatus = 'NOT_STARTED',
) =>
  ({
    id,
    title: id,
    orderIndex,
    status: 'PUBLISHED',
    exerciseCount: 1,
    confidence: 'HIGH',
    progressStatus,
    bestScore: null,
    unitId,
    orderInUnit,
  }) as PathLessonRow;
const U = (id: string, orderIndex: number) =>
  ({ id, title: id, orderIndex, status: 'READY', guidebookMd: null }) as PathUnitRow;

it('khoá rỗng trả units rỗng', () => {
  expect(buildCoursePath('c', [], [])).toEqual({ courseId: 'c', units: [] });
});
it('sắp chương theo orderIndex, bài theo orderInUnit rồi orderIndex', () => {
  const p = buildCoursePath(
    'c',
    [U('u2', 1), U('u1', 0)],
    [L('b', 'u1', 1), L('a', 'u1', 0), L('x', 'u2', 0, 5), L('y', 'u2', 0, 4)],
  );
  expect(p.units.map((u) => u.id)).toEqual(['u1', 'u2']);
  expect(p.units[0].lessons.map((l) => l.id)).toEqual(['a', 'b']);
  expect(p.units[1].lessons.map((l) => l.id)).toEqual(['y', 'x']);
});
it('bài không có unitId vào chương đầu; không có chương thì tạo chương ảo "default"', () => {
  expect(buildCoursePath('c', [U('u1', 0)], [L('a', null, 0)]).units[0].lessons[0].id).toBe('a');
  const p = buildCoursePath('c', [], [L('a', null, 0)]);
  expect(p.units).toHaveLength(1);
  expect(p.units[0]).toMatchObject({
    id: 'default',
    title: 'Chương 1',
    status: 'READY',
    lessonCount: 1,
  });
});
it('đếm bài hoàn thành và bỏ unitId/orderInUnit khỏi đầu ra', () => {
  const u = buildCoursePath('c', [U('u1', 0)], [L('a', 'u1', 0, 0, 'COMPLETED'), L('b', 'u1', 1)])
    .units[0];
  expect(u).toMatchObject({ completedCount: 1, lessonCount: 2 });
  expect(u.lessons[0]).not.toHaveProperty('unitId');
});
it('chương chưa có bài (PENDING) vẫn hiện', () => {
  expect(
    buildCoursePath('c', [U('u1', 0), { ...U('u2', 1), status: 'PENDING' }], [L('a', 'u1', 0)])
      .units[1],
  ).toMatchObject({ status: 'PENDING', lessons: [], lessonCount: 0 });
});
```

- [ ] **Step 2: Chạy test, phải fail**
      Run: `npx vitest run apps/api/src/domains/learning/application/__tests__/course-path.test.ts`
      Expected: FAIL, không tìm thấy module.
- [ ] **Step 3: Viết `buildCoursePath`** trong `course-path.ts`. Không gọi DB, không mutate đầu vào. Bài có `unitId` không khớp chương nào thì xử lý như `null`.
- [ ] **Step 4: Chạy test, phải pass.** Cùng lệnh ở Step 2. Expected: 5 passed.
- [ ] **Step 5: Nối vào service và controller**
  - `coursePath` dùng `readableCourse` như `listSummaries` (`lessons.service.ts:29`). Lấy `units` từ `listUnitsForCourse`. Tạo `PathLessonRow` bằng cách dùng lại logic map của `listSummaries`, thêm `unitId` và `orderInUnit`. Tách phần map thành hàm private dùng chung, không chép lại.
  - Route `@Get('courses/:courseId/path') @Auth()`, param `zodParam(idSchema)`.
- [ ] **Step 6: Gate API**
      Run: `npm run typecheck && npx vitest run apps/api`
      Expected: 0 lỗi typecheck, mọi test pass.
- [ ] **Step 7: Commit**

```bash
git add apps/api/src/domains/learning
git commit -m "feat(api): GET /courses/:courseId/path trả lộ trình chương và bài"
```

### Task 4: Worker gán bài mới vào chương mặc định

**Files:**

- Modify: `apps/worker/src/processors/commit-generation.ts:31` (trước `tx.lesson.createMany`)
- Test: `apps/worker/src/processors/__tests__/commit-generation.integration.test.ts` (thêm case, chạy trên CI)

**Interfaces:**

- Consumes: `Unit` với compound unique `courseId_orderIndex` (Task 1).
- Produces: mọi `Lesson` do `commitGeneration` tạo đều có `unitId` của chương `orderIndex = 0` và `orderInUnit = orderIndex`.

- [ ] **Step 1: Viết test lỗi** trong file integration (theo mẫu các case sẵn có trong file): sau `commitGeneration` thành công, mọi lesson của khoá có `unitId` khác null, đúng một `Unit` có `orderIndex: 0, status: 'READY'`. Gọi lần hai cho cùng khoá (REGENERATE hoặc job thứ hai) thì vẫn chỉ có một `Unit`.
- [ ] **Step 2: Sửa `commitGeneration`**
  - Nếu `rows.lessons.length > 0`, lấy `courseId` từ `rows.lessons[0].courseId`.
  - `tx.unit.upsert({ where: { courseId_orderIndex: { courseId, orderIndex: 0 } }, create: { courseId, orderIndex: 0, title: 'Chương 1', status: 'READY' }, update: {} })`.
  - Map các row: thêm `unitId: unit.id, orderInUnit: row.orderIndex`.
  - Viết comment một dòng: `// shortcut: G1 gom mọi bài vào chương 0; G2 thay bằng GENERATE_UNIT theo chương.`
- [ ] **Step 3: Gate**
      Run: `npm run typecheck && npx vitest run apps/worker`
      Expected: unit test pass. File integration bị bỏ qua ở máy dev và chạy trên CI.
- [ ] **Step 4: Commit**

```bash
git add apps/worker/src/processors
git commit -m "feat(worker): gán bài mới vào chương mặc định khi commit generation"
```

### Task 5: Gate toàn repo và PR

- [ ] **Step 1:**
      Run: `npm run lint && npm run typecheck && npm test`
      Expected: tất cả pass, Prettier sạch.
- [ ] **Step 2:** Push nhánh `feat/g1-units-path`, mở PR. Mô tả PR ghi rõ:
  - migration `20261216100000_units_concepts` có backfill;
  - integration test chỉ chạy trên CI;
  - UI chưa dùng `/path`, để G6 làm.
- [ ] **Step 3:** CI xanh, gồm cả job integration và migration.
