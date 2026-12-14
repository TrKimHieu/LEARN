# G3: Dạng bài mới và chất lượng — kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Thêm câu hỏi `MATCHING`, `ORDERING`, và ngân hàng từ cho `FILL_BLANK`. Thêm validator bám nguồn (E3), chống câu lặp bằng `contentHash` (E4), và trả `source` khi kiểm tra câu trả lời.

**Architecture:**

- `Question.payload` (JSON) giữ phần công khai, đã xáo sẵn ở worker. API trả nguyên vẹn, không có code xáo ở API.
- Đáp án thật nằm trong `correctAnswer`:
  - MATCHING: `{pairs}`
  - ORDERING: `{order}`
  - FILL_BLANK: `{acceptable}` như cũ
- Client hiển thị theo `payload`.
- `contentHash` được tính ở worker. Câu trùng hash trong cùng khoá bị bỏ trước khi ghi DB.

**Spec:** `docs/FULL_FEATURE_SPEC.md` §4 2.1–2.3, §5 E3/E4, §6 G3.

## Global Constraints

- Prompt bài học lên `lesson@4`. Mock provider và fixture phải sinh được dạng mới.
- MATCHING có 3–5 cặp, không được trùng vế. ORDERING có 3–7 bước, không được trùng bước. Ngân hàng từ của FILL_BLANK gồm đáp án và 2–4 từ nhiễu.
- ⚙ Bài có từ 3 câu trở lên thì phải dùng ít nhất 3 dạng câu khác nhau.
- Contracts đổi thì chạy `npm run contracts:hash`. Mobile chạy `tsc`, `lint`, `test`.

## Rulings

- **R1:** không làm unique `(courseId, contentHash)` ở DB, vì `Question` không có `courseId`. Worker lọc câu trùng theo khoá học, DB chỉ đặt index. Cái giá: hai chương sinh song song vẫn có thể ra câu trùng nhau.
- **R2:** MATCHING chấm theo kiểu đúng hết hoặc sai, không tính điểm theo tỉ lệ cặp như spec. Lý do: luồng chấm hiện chỉ có `isCorrect` dạng boolean.
- **R3:** câu không qua validator E3 thì sinh lại cả bài theo cơ chế retry hiện có, không sinh lại riêng câu đó.
- **R4:** bỏ `PASSAGE_CHOICE`, `conceptId`, `Question.difficulty` (đều là P1).
- **R5:** `source` chỉ thêm vào `/exercise/check`, như spec 2.3.

## Review Focus

1. Client cũ gặp loại câu mới: web và mobile phải hiển thị được, không được crash.
2. Ôn tập (`answerTextOf`) với MATCHING và ORDERING phải có mặt sau thẻ, không được rỗng.
3. Bỏ câu trùng làm exercise hết câu: exercise đó bị bỏ, `orderIndex` liên tục.
4. Câu có `sourceChunkId` không còn chunk: `source` trả `null`.

### Task 1: DB và contracts

- Thêm `QuestionType` `MATCHING`, `ORDERING`; thêm `Question.payload Json?`, `contentHash String?` và `@@index([contentHash])`.
- Contracts:
  - `questionTypeSchema` thêm 2 dạng.
  - `questionReadSchema.payload`: `{left[], right[]}` | `{steps[]}` | `{bank[]}` | null.
  - Answer thêm `MATCHING {pairs:[{left,right}]}` và `ORDERING {order:string[]}`.
  - `checkResultSchema.source {chunkId, page, quote} | null`.

### Task 2: AI

- Thêm schema output `MATCHING {pairs}`, `ORDERING {steps}`; `FILL_BLANK.distractors` (2–4 từ).
- Luật nghiệp vụ: trùng vế/bước, từ nhiễu trùng đáp án, ít nhất 3 dạng.
- Bám nguồn: đáp án FILL_BLANK phải xuất hiện trong chunk; mỗi vế phải của MATCHING phải có từ chung với chunk.
- Prompt `lesson@4`, mock provider, `questionContentHash(q)`.

### Task 3: Worker

- `buildLessonRows` ghi `payload` đã xáo, `correctAnswer` và `contentHash`.
- Bỏ câu có hash trùng với khoá học hoặc trùng trong batch.
- Bỏ exercise rỗng.

### Task 4: API

- `gradeAnswer` chấm MATCHING và ORDERING.
- `rawAnswerOf`, `answerTextOf`.
- Đọc câu hỏi trả `payload`.
- `check` trả `source`.

### Task 5: Client

- Mobile: thêm module `matching`, `ordering` vào registry, `FILL_BLANK` hiện ngân hàng từ, sửa `describeCorrect`/`describeGiven`, mock API.
- Web: `question-card` thêm phần tương tự.

### Task 6: Gate, review, PR
