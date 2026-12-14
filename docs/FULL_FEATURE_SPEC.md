# LEARN — Kiểm kê tính năng và đặc tả đầy đủ (trước đợt làm lại UI/UX)

Ngày: 15/12/2026. Phạm vi: `apps/api`, `apps/worker`, `apps/web`, `apps/mobile`, `packages/ai`, `packages/contracts`, `packages/db`.

## 0. Mục tiêu và quyết định đã chốt

**Mục tiêu:** biến LEARN thành nền tảng học từ chính tài liệu của người dùng theo kiểu Duolingo. Tải tài liệu lên, có ngay một lộ trình theo chương. Học bằng nhiều dạng bài. Ôn ngắt quãng đến khi thuộc. Phần lõi (dữ liệu, API, pipeline AI) phải xong trước khi làm lại giao diện.

**Không làm (non-goals):**

- Thư viện khoá học công khai hay chợ nội dung.
- Học ngôn ngữ chuyên biệt (phát âm, chấm nói).
- TTS trên server (đã thử Piper, bỏ vì quá nặng cho API).

**Thất bại dù chạy được (anti-goals):**

- Người dùng bị chặn học vì game hoá (hết tim, khoá chương).
- AI sinh câu hỏi sai, hoặc trích dẫn không có trong tài liệu, mà không có cách báo hay sửa.
- Chi phí AI tăng theo số tài liệu tải lên thay vì theo phần thực sự được học.

**Quyết định của chủ sản phẩm:**

| #   | Quyết định                                                                                                                             |
| --- | -------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Lộ trình hiển thị **tuần tự theo chương** kiểu Duolingo, có gợi ý "bài tiếp theo", nhưng **không khoá**: được nhảy tới bất kỳ bài nào. |
| D2  | **Tim (năng lượng):** hết tim vẫn học tiếp, chỉ **mất thưởng** (XP nhân, rương). Không bao giờ chặn học.                               |
| D3  | AI Tutor và các phần sinh thêm bằng AI: **gói miễn phí dùng được, có giới hạn lượt**.                                                  |
| D4  | Kiến trúc sinh nội dung theo **hướng B: hai pha** (xem §3).                                                                            |

**Quyết định do kỹ sư đề xuất** (đánh dấu ⚙ trong tài liệu; chủ sản phẩm có thể đổi):

- ⚙ Chương "xong" khi mọi bài trong chương đạt mức thành thạo, không phụ thuộc thứ tự học. Rương mở theo cùng quy tắc.
- ⚙ Không có bài kiểm tra vượt chương (không cần vì đã không khoá).
- ⚙ Mỗi câu hỏi gắn với một **khái niệm** (lấy ý từ hướng C) để chống trùng và gom lỗi sai theo khái niệm.

## 1. Kiểm kê hiện trạng

### 1.1 Đã chạy ổn (Done)

| Mảng                  | Hiện có                                                                                                                                                                                                                | Vị trí chính                                                     |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Tài khoản             | Đăng ký, đăng nhập, xác thực email OTP, quên/đổi mật khẩu, đăng xuất mọi thiết bị. Xoá tài khoản trong app và trên web (`/delete-account`).                                                                            | `domains/auth`, `apps/web/src/app/delete-account`                |
| Nhập tài liệu         | Trích chữ **ngay trên máy**: PDF (pdf.js, kèm OCR cho trang ảnh), ảnh (OCR), TXT, MD, DOCX, PPTX. Server nhận text, chia chunk theo mục (`DocumentChunk.headingPath`, `pageFrom/To`).                                  | `apps/mobile/src/features/import`, `processors/document-extract` |
| Sinh khoá học         | Pipeline `outline@2`, rồi sinh bài học và bài tập song song. Có validator chunkId, kiểm trích dẫn `[n]`, thử lại kèm `previousError`, độ tin cậy `LessonConfidence`, giới hạn chi phí mỗi job (`AI_JOB_MAX_COST_USD`). | `packages/ai`, `processors/lesson-generate`, `commit-generation` |
| Bài học               | Markdown, trích dẫn `[n]` mở đúng đoạn và trang PDF gốc (`source-viewer`). Có chỉnh sửa và tạo lại bài.                                                                                                                | `apps/mobile/src/app/course`, `source-viewer.tsx`                |
| Bài tập               | 4 dạng: `MULTIPLE_CHOICE`, `TRUE_FALSE`, `SHORT_ANSWER`, `FILL_BLANK`. Có `explanation`, `sourceChunkId` cho từng câu, kiểm từng câu (`/exercise/check`), nộp bài idempotent (dùng được offline).                      | `domains/learning`, `features/exercises`                         |
| Ôn câu hỏi            | `CardSchedule` theo SM-2 cho từng câu hỏi, kèm hàng đợi ôn hằng ngày.                                                                                                                                                  | `domains/reviews`, `core/srs`                                    |
| Thẻ ghi nhớ           | Bộ thẻ tự tạo, AI sinh thẻ nháp (`FlashcardDraft`) để duyệt. Ôn thẻ 2 mức Quên/Nhớ, vuốt trái/phải (nhánh `feat/card-swipe`, chưa merge).                                                                              | `domains/flashcards`, `features/flashcards`                      |
| Game hoá              | XP (`XpEvent`, chống cộng trùng theo ngày), chuỗi ngày học tính từ lịch sử, bạn bè và bảng xếp hạng.                                                                                                                   | `domains/gamification`, `progress.service.ts`                    |
| Thông báo             | Hộp thông báo, push (Expo): chia sẻ khoá học, AI xong, nhắc ôn 19:00 theo múi giờ (mặc định bật).                                                                                                                      | `domains/notifications`, `review-reminder.processor`             |
| Chia sẻ và kiểm duyệt | Chia sẻ khoá học qua link hoặc thành viên, báo cáo nội dung, chặn người dùng.                                                                                                                                          | `domains/courses`, `domains/moderation`                          |
| Gói                   | FREE/PRO/TEAM với hạn mức `COURSES_CREATED`, `DOCUMENTS_UPLOADED`, `PAGES_PROCESSED`, `AI_JOBS_RUN`. Thanh toán ở chế độ demo.                                                                                         | `domains/subscriptions`, `seed.ts`                               |
| Tiện ích              | Đọc to (`expo-speech`), trả lời bằng giọng nói (chỉ ở dev build), chế độ tập trung (Pomodoro), offline outbox, dark mode, a11y cơ bản.                                                                                 | `apps/mobile/src/lib`                                            |
| Store                 | Trang quyền riêng tư, điều khoản (bản nháp), xoá tài khoản.                                                                                                                                                            | `apps/web/src/app/{privacy,terms}`                               |

### 1.2 Đang dở hoặc thiếu mảnh ghép

| Mảng              | Thiếu                                                                                                                         | Hệ quả                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Cấu trúc khoá học | **Không có cấp Chương (Unit).** `Lesson` phẳng, `orderIndex` duy nhất trong khoá. Tối đa 20 bài mỗi outline.                  | Tài liệu dài bị nén vào 20 bài, không có lộ trình và không có tóm tắt đầu chương.           |
| Sinh nội dung     | Sinh **cả khoá trong một job**. Người dùng chờ toàn bộ xong mới học. Không có trạng thái theo từng phần.                      | Tài liệu dài phải chờ lâu, tốn AI cho phần không học tới, một bài lỗi làm khó xử lý cả job. |
| Dạng bài          | Chưa có nối cặp, sắp xếp thứ tự, đọc đoạn trích, ngân hàng từ cho điền khuyết, gợi ý ngữ cảnh.                                | Bài tập đơn điệu.                                                                           |
| Khái niệm         | Không có bảng thuật ngữ hay khái niệm.                                                                                        | Không chống trùng câu hỏi, không sinh thẻ thuật ngữ tự động từ tài liệu.                    |
| Thành thạo        | `LearningProgress` chỉ có `NOT_STARTED/IN_PROGRESS/COMPLETED` và `bestScore`. Không có độ thành thạo giảm dần theo thời gian. | Không làm được hiệu ứng "nút bài nứt" khi lâu không ôn.                                     |
| Kho lỗi sai       | `CardSchedule` ôn **mọi** câu đã làm, không tách riêng câu sai, không có màn "Lỗi sai".                                       | Người học không ôn trúng điểm yếu.                                                          |
| AI Tutor          | Chưa có.                                                                                                                      | Không giải thích lại được khi người học chưa hiểu.                                          |
| Game hoá          | Chưa có đóng băng chuỗi, tim, nhiệm vụ ngày/tháng, rương, XP nhân.                                                            | Vòng giữ chân người học yếu.                                                                |
| Cá nhân hoá       | Chưa có mục tiêu phút mỗi ngày, độ khó, bookmark, nút chuyển nhanh khoá đang học.                                             |                                                                                             |
| Hạn mức AI        | Hạn mức tính theo "AI job". Chưa có hạn mức theo lượt Tutor hay token mỗi ngày.                                               | Không áp dụng được D3.                                                                      |
| Nhập              | Chưa nhập từ link bài viết. Web chưa có OCR.                                                                                  |                                                                                             |
| Vận hành          | Chưa có crash reporting. Migration `reports_blocks` và `push_reminders` chưa chạy trên production.                            |                                                                                             |

### 1.3 Lỗ hổng trong hành trình "tải lên → học → thuộc"

1. **Chờ:** sau khi tải lên, người dùng chờ cả khoá được sinh xong và không biết còn bao lâu (chỉ có trạng thái job).
2. **Định hướng:** sau khi sinh xong chỉ có danh sách bài, không có "hôm nay học gì", không có lộ trình hay mục tiêu.
3. **Hiểu:** làm sai chỉ thấy `explanation`. Không hỏi lại được, và chưa có nút nhảy từ câu hỏi sang trích dẫn gốc ngay trong lúc làm bài.
4. **Củng cố:** ôn tập trộn mọi câu, không ưu tiên câu sai và không nhắc đúng bài sắp quên.
5. **Kết thúc:** không có mốc "đã thuộc tài liệu" (mọi chương thành thạo), nên không có cảm giác hoàn thành.
6. **Chất lượng:** câu hỏi sai hoặc trùng chỉ báo cáo được qua kiểm duyệt chung, không có vòng tự sửa.

## 2. Mô hình dữ liệu đích (tóm tắt)

Thêm vào `schema.prisma`. Chỉ thêm, không đổi tên bảng hay cột cũ.

```
Unit            id, courseId, documentId?, orderIndex, title, guidebookMd, status(UnitStatus), sourceChunkIds[], createdAt
                @@unique([courseId, orderIndex])
UnitStatus      PENDING | GENERATING | READY | FAILED
Lesson          + unitId (nullable cho khoá cũ), + orderInUnit
Concept         id, courseId, unitId, term, definition, sourceChunkId, aliases[]   @@unique([courseId, term chuẩn hoá])
Question        + conceptId?, + difficulty(BASIC|DEEP|APPLY), + payload Json (dạng mới), + contentHash
QuestionType    + MATCHING | ORDERING | PASSAGE_CHOICE
LessonMastery   userId, lessonId, strength 0..1, lastPracticedAt, halfLifeDays   @@unique([userId, lessonId])
MistakeItem     userId, questionId, firstWrongAt, lastWrongAt, wrongCount, resolvedAt?   @@unique([userId, questionId])
TutorMessage    id, userId, questionId?, lessonId?, role, content, sourceChunkIds[], createdAt
Bookmark        userId, targetType(QUESTION|CHUNK|LESSON), targetId, note?, createdAt   @@unique([userId, targetType, targetId])
UserPrefs       userId, dailyGoalMinutes(5|10|15|20), difficulty, activeCourseId?
StreakState     userId, freezesAvailable, freezeUsedDays[], longest
Quest           userId, day|month, kind, target, progress, claimedAt?
Chest           userId, unitId, openedAt?, reward Json
Hearts          userId, hearts, refillAt
UsageMetric     + TUTOR_MESSAGES (window: day)
AIJobType       + GENERATE_OUTLINE | GENERATE_UNIT
```

⚙ `MistakeItem` và `LessonMastery` tách khỏi `CardSchedule`, để SM-2 cho từng câu vẫn chạy như cũ. Kho lỗi sai chỉ là một góc nhìn ưu tiên.

## 3. Các hướng đã cân nhắc (Approaches)

| Hướng | Cách làm                                                                                                                                       | Đánh đổi                                                                                                               |                                |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| A     | Giữ sinh toàn bộ một lượt, chỉ thêm cấp Chương.                                                                                                | Ít sửa. Tài liệu dài chờ lâu, tốn AI cho phần không học.                                                               | Bỏ                             |
| **B** | **Hai pha:** (1) outline nhanh gồm chương, khái niệm, guidebook; (2) sinh từng chương, Chương 1 ngay, các chương sau sinh nền hoặc khi mở tới. | Học được sau vài chục giây, chi phí theo mức dùng. Thêm trạng thái theo chương và xử lý khi nhảy tới chương chưa sinh. | **Chọn**                       |
| C     | Ngân hàng câu hỏi theo khái niệm, bài học lắp ghép từ đó.                                                                                      | Ôn tập và chống lặp tốt nhất. Phải làm lại gần hết schema bài tập và worker.                                           | Bỏ (chỉ lấy ý gắn `conceptId`) |

## 4. Đặc tả theo 6 trụ cột

Mỗi tính năng ghi: **Mục đích · Luồng · Vào/Ra · Ưu tiên** (P0 cốt lõi trước khi làm lại UI · P1 nên có · P2 mở rộng).

### Trụ cột 1 — Nhập và xử lý tài liệu

**1.1 Pipeline hai pha theo chương — P0**

- _Mục đích:_ học Chương 1 trong khi AI xử lý tiếp, chi phí theo mức dùng.
- _Luồng:_
  1. `EXTRACT_DOCUMENT` (đã có) chạy xong.
  2. `GENERATE_OUTLINE` tạo `Unit[]` (status `PENDING`), `Concept[]` và `guidebookMd` cho từng chương, lấy từ heading cộng preview chunk. Mô hình dùng: `LLM_MODEL_FAST`.
  3. Enqueue `GENERATE_UNIT` cho chương 1 với ưu tiên cao.
  4. Chương 2 trở đi: ⚙ sinh nền tối đa 2 chương kế tiếp. Phần còn lại sinh khi người dùng mở chương, hoặc khi chương trước đạt 50% bài.
  5. Mỗi chương xong thì gửi notification `AI_JOB_FINISHED` (chỉ lần đầu cho cả khoá) và đổi `Unit.status`.
- _Vào/Ra:_
  - Vào: `documentId`, `language`, `UserPrefs.difficulty`.
  - Ra: `Unit`, `Concept`, `Lesson`, `Exercise`, `Question`.
  - API:
    - `GET /courses/:id/path` trả về chương, bài, trạng thái và thành thạo.
    - `POST /units/:id/generate` cho phép yêu cầu sinh ngay.
- _Ràng buộc:_
  - Outline không còn giới hạn 20 bài. ⚙ Tối đa 30 chương, mỗi chương 3–8 bài (3–5 phút mỗi bài).
  - Chunk được giữ nguyên. Chương chỉ tham chiếu `sourceChunkIds`.

**1.2 Guidebook (bí kíp) đầu chương — P0**

- _Mục đích:_ đọc nhanh trước khi học hoặc trước khi thi.
- _Luồng:_ sinh cùng outline, gồm 5–8 gạch đầu dòng có `[n]` và danh sách thuật ngữ của chương. Hiện ở đầu chương.
- _Vào/Ra:_ chunk của chương, ra `Unit.guidebookMd`.
- Đã có validator trích dẫn để dùng lại.

**1.3 Trích khái niệm và thuật ngữ — P0**

- _Mục đích:_ nguồn cho thẻ thuật ngữ, chống trùng câu hỏi, gom lỗi sai theo khái niệm.
- _Luồng:_ sinh trong outline. Chuẩn hoá `term` (bỏ dấu câu, viết thường) rồi upsert theo `(courseId, term)`.
- _Vào/Ra:_ ra `Concept{term, definition, sourceChunkId}`.

**1.4 Tiến trình xử lý theo phần — P0**

- _Mục đích:_ người dùng thấy rõ đang ở bước nào.
- _Luồng:_ `AIJob.progress` theo các bước `extract → outline → unit k/n`, đẩy qua SSE (`ai.controller` đã có stream) hoặc polling.
- _Ra:_ `{stage, unitsReady, unitsTotal, etaSeconds?}`.

**1.5 Nhập từ link bài viết — P1**

- _Luồng:_
  - Server tải URL qua allowlist giao thức `https`, chặn IP nội bộ (chống SSRF), giới hạn 5 MB và 10 giây.
  - Lấy nội dung chính bằng Readability, rồi đi vào cùng đường text như hiện có.
- _Vào/Ra:_ URL vào, `Document{sourceType: URL}` ra.

**1.6 OCR và Office trên web — P2**

- Hiện chỉ có trên mobile. Web dùng pdf.js và tesseract.js chạy trong Web Worker.

**1.7 Thông báo chất lượng đầu vào — P1**

- Phát hiện tài liệu quá ngắn (dưới 300 từ), quá dài (vượt `PAGES_PROCESSED`), hay chủ yếu là bảng hoặc ảnh. Cảnh báo trước khi tốn job.

### Trụ cột 2 — Bài học và dạng bài tập

**2.1 Thêm dạng câu hỏi — P0 (MATCHING, ORDERING) · P1 (PASSAGE_CHOICE)**

- _Mục đích:_ đa dạng hoá bài, kiểm tra hiểu quan hệ và quy trình.
- _Dữ liệu:_ `Question.payload` (JSON, có schema zod trong contracts):
  - `MATCHING`: `{pairs:[{left,right}]}`, từ 3 đến 5 cặp. Chấm từng cặp, điểm tính tỉ lệ.
  - `ORDERING`: `{steps:[...]}` theo thứ tự đúng, client nhận bản xáo trộn. ⚙ Chỉ đúng khi khớp hoàn toàn, có giải thích bước sai đầu tiên.
  - `PASSAGE_CHOICE`: `{passage, ...MULTIPLE_CHOICE}`, đoạn trích lấy nguyên văn từ chunk.
- _Luồng AI:_ prompt bài học chọn dạng theo loại nội dung. Quy trình hay bước nào thì `ORDERING`; định nghĩa thì `MATCHING`.
- ⚙ Mỗi bài có ít nhất 3 dạng khác nhau.
- _Validator:_
  - `ORDERING` phải có từ 3 đến 7 bước.
  - `MATCHING` không được có vế trùng.
  - `PASSAGE_CHOICE.passage` phải là chuỗi con của chunk nguồn.

**2.2 Điền khuyết có ngân hàng từ — P0**

- `FILL_BLANK.payload = {text với ___, bank:[đáp án + 2–4 từ nhiễu cùng loại]}`. Chấm không phân biệt hoa thường và dấu câu.
- Từ nhiễu ưu tiên lấy từ `Concept` cùng chương.

**2.3 Giải thích đáp án kèm trích dẫn — P0**

- Sau khi kiểm, trả `{correct, explanation, source:{chunkId, page, quote}}`. Bấm vào thì mở `source-viewer` đúng trang (đã có).
- _Việc cần làm:_ thêm `source` vào response của `/exercise/check`. Validator bắt `explanation` không rỗng.

**2.4 Gợi ý ngữ cảnh (Context Hint) — P1**

- _Luồng:_
  - Thuật ngữ trong đề trùng với `Concept.term` được gạch chân nét đứt.
  - Chạm vào thì hiện `definition` và trích dẫn.
  - Không tốn AI lúc chạy (khớp chuỗi trên client theo danh sách khái niệm của chương).
- ⚙ Mỗi câu xem gợi ý thì XP câu đó giảm 50%.

**2.5 Độ khó (Cơ bản / Hiểu sâu / Vận dụng) — P1**

- `Question.difficulty`. Sinh tỉ lệ theo `UserPrefs.difficulty`, ⚙ ví dụ 60/30/10.
- Đổi độ khó không sinh lại bài cũ, chỉ ảnh hưởng chương chưa sinh và lượt luyện tập.

### Trụ cột 3 — Ôn tập và ghi nhớ sâu

**3.1 Kho lỗi sai — P0**

- _Luồng:_
  - Trả lời sai thì upsert `MistakeItem`.
  - Màn "Lỗi sai" trộn các câu chưa `resolvedAt`, ưu tiên `wrongCount` cao và gần đây.
  - Đúng 2 lần liên tiếp ở các phiên khác nhau thì `resolvedAt` được đặt.
- _API:_ `GET /reviews/mistakes?courseId=`, `POST /reviews/mistakes/:questionId`, dùng lại cơ chế idempotency.

**3.2 Thành thạo bài và "nứt" theo thời gian — P0**

- _Mô hình:_ ⚙ `strength = exp(-Δt / halfLife)`.
  - Làm bài hoặc ôn đạt từ 80% trở lên thì `halfLife` nhân 2, tối đa 60 ngày.
  - Dưới 50% thì `halfLife` chia 2, tối thiểu 1 ngày.
- _Hiển thị:_ `strength` từ 0,8 trở lên là vàng hay đầy; 0,5 đến 0,8 là mờ; dưới 0,5 là nứt.
- Chương thành thạo khi mọi bài có `strength` từ 0,8 trở lên.
- _API:_ `GET /courses/:id/path` trả `strength` theo từng bài. Tính khi đọc, không cần cron.

**3.3 Thẻ thuật ngữ tự động — P1**

- Mỗi `Concept` sinh một thẻ (mặt trước là term, mặt sau là definition kèm trích dẫn) vào một bộ thẻ "Thuật ngữ — {khoá}". Không tốn thêm AI vì đã có từ outline.
- Dùng SM-2 2 mức như bộ thẻ hiện có.

**3.4 Luyện tập hằng ngày hợp nhất — P1**

- Một nút "Ôn hôm nay" gộp câu đến hạn (`CardSchedule`), lỗi sai, thẻ và bài đang nứt.
- ⚙ Thứ tự ưu tiên: lỗi sai, rồi bài nứt, rồi đến hạn. Giới hạn theo `dailyGoalMinutes`.

**3.5 AI Tutor (hỏi nhanh tại câu hỏi) — P1**

- _Luồng:_
  - Ở câu đang làm hoặc vừa sai, bấm "Hỏi thêm" để mở khung chat.
  - Ngữ cảnh gửi đi gồm câu hỏi, đáp án của người dùng, giải thích, chunk nguồn và tối đa 3 chunk kề.
  - Câu trả lời bắt buộc dẫn `[n]`.
- _Ràng buộc chi phí (D3):_
  - `UsageMetric.TUTOR_MESSAGES`: ⚙ FREE 10 lượt mỗi ngày, PRO 100 lượt mỗi ngày.
  - Dùng `LLM_MODEL_FAST`, giới hạn 800 token đầu ra, cache theo `(questionId, hash(câu hỏi chuẩn hoá))`.
- _Vào/Ra:_ `POST /tutor {questionId, message}` trả về stream text cộng `sourceChunkIds`, rồi lưu vào `TutorMessage`.
- _Chống bịa:_ prompt chỉ được dùng chunk đã cấp. Validator bỏ các `[n]` ngoài phạm vi.

### Trụ cột 4 — Game hoá và giữ chân

**4.1 Chuỗi ngày học kèm đóng băng — P0**

- Chuỗi hiện được tính từ lịch sử (`progress.service.ts`). Thêm `StreakState.freezesAvailable` (tối đa 2).
- Ngày lỡ học có freeze thì tự dùng và ghi vào `freezeUsedDays`. Phép tính chuỗi coi những ngày đó là có học.
- Nhận freeze: ⚙ mỗi 7 ngày liên tiếp được 1, hoặc từ rương.
- Ngày tính theo múi giờ của người dùng (`User.timezone` đã có).

**4.2 XP và tim — P1**

- Tim: tối đa 5. Sai một câu mất 1 tim. ⚙ Hồi 1 tim mỗi 30 phút, ôn lỗi sai đúng 1 câu thì được +1 tim.
- **Hết tim vẫn học tiếp (D2), chỉ bị:**
  - XP câu tính hệ số 0,5;
  - không mở được rương;
  - mất XP nhân.
- XP nhân x2 trong 10 phút sau khi mở rương: `XpEvent.amount` nhân hệ số khi ghi, lưu `boostUntil` trong `Hearts` hoặc `UserPrefs`.
- Toàn bộ tính trên server. Client chỉ hiển thị.

**4.3 Nhiệm vụ ngày và tháng — P1**

- Mỗi ngày 3 nhiệm vụ, sinh theo luật (không dùng AI) lúc mở app lần đầu trong ngày, ví dụ:
  - hoàn thành 1 bài;
  - ôn 10 lỗi sai;
  - đạt mục tiêu số phút;
  - làm đúng 5 câu liền.
- Nhiệm vụ tháng: tổng số nhiệm vụ ngày đã xong.
- `Quest.progress` cập nhật từ các sự kiện đã có (submission, review, XP).

**4.4 Rương trên lộ trình — P1**

- Đặt sau mỗi chương, ⚙ hoặc sau mỗi 3 bài.
- Mở được khi các bài trước nó hoàn thành và còn tim (D2).
- Phần thưởng gồm XP, freeze, x2 XP 10 phút. Random có seed theo `(userId, chestId)` để không cày lại được.

**4.5 Mốc "Đã thuộc tài liệu" — P1**

- Mọi chương đều thành thạo thì có huy hiệu, thông báo, và gợi ý lịch ôn duy trì.

### Trụ cột 5 — Thư viện và cá nhân hoá

**5.1 Khoá đang học và chuyển nhanh — P0**

- `UserPrefs.activeCourseId`. Màn chính hiện lộ trình của khoá này, có nút chuyển nhanh giữa các khoá gần đây.
- _API:_ `PATCH /me/prefs`.

**5.2 Mục tiêu phút mỗi ngày — P1**

- 5, 10, 15 hoặc 20 phút. Đo bằng `Submission.durationMs` cộng thời gian ôn.
- Dùng cho nhiệm vụ, nhắc học và giới hạn "Ôn hôm nay".

**5.3 Độ khó mặc định — P1**

- Xem 2.5.

**5.4 Bookmark — P2**

- Đánh dấu câu hỏi, đoạn trích hoặc bài học, kèm ghi chú.
- Có màn "Đã lưu" theo từng khoá, và có thể đưa vào "Ôn hôm nay".

### Trụ cột 6 — Tài khoản, đồng bộ và vận hành

**6.1 Đồng bộ nhiều thiết bị — P0 (đã có phần lớn)**

- Mọi trạng thái mới (mastery, mistakes, hearts, quests, prefs) lưu trên server, có idempotency key giống submission để offline outbox gửi lại an toàn.

**6.2 Nhắc học đúng giờ — P1**

- Hiện cố định lúc 19:00. Thêm `UserPrefs.reminderHour`.
- Nội dung nhắc cụ thể, ví dụ "3 bài đang nứt" hay "chuỗi 12 ngày sắp mất". Gửi bằng processor đã có.

**6.3 Thống kê tổng quan — P1**

- Gồm: phút học, số bài thành thạo, tỉ lệ đúng theo chương, khái niệm hay sai nhất.
- `progress/overview` đã có, mở rộng thêm.

**6.4 Tuân thủ Store — P0 (gần xong)**

- Đã có xoá tài khoản (app và web) và trang quyền riêng tư.
- Còn lại:
  - pháp lý duyệt Điều khoản;
  - crash reporting;
  - chạy migration trên production;
  - khai Data safety cho dữ liệu Tutor.

**6.5 Hạn mức AI theo ngày — P0 (điều kiện của D3)**

- Thêm cửa sổ `day` cho `UsageCounter`. Hạn mức gồm `TUTOR_MESSAGES` và ⚙ `UNITS_GENERATED` (thay cho `AI_JOBS_RUN`, vì một khoá giờ có nhiều job chương).

## 5. Điểm mù kỹ thuật khi biến tài liệu thành bài học

| #   | Vấn đề                                                         | Xử lý ở tầng dữ liệu và backend                                                                                                                                                                                                                                                                                                    |
| --- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | **Tài liệu quá dài** (hàng trăm trang), outline vượt context.  | Outline phân cấp: gom chunk theo `headingPath` cấp 1, mỗi nhóm một lần gọi nhỏ, rồi một lần gọi hợp nhất tạo danh sách chương. Hạn mức `PAGES_PROCESSED` vẫn giữ. Chương chỉ lưu `sourceChunkIds` (không chép text).                                                                                                               |
| E2  | **Tài liệu không có heading** (ảnh chụp, OCR).                 | Chunker tách theo độ dài, sau đó outline gộp theo chủ đề. Bắt buộc mọi chunk có nội dung thuộc ít nhất một chương (luật bao phủ của `outline@2`).                                                                                                                                                                                  |
| E3  | **AI bịa hoặc sai lệch.**                                      | Giữ validator hiện có: chunkId thật, `[n]` hợp lệ. Thêm: `PASSAGE_CHOICE` phải trích nguyên văn, đáp án `FILL_BLANK` phải xuất hiện trong chunk, `MATCHING.right` phải có độ phủ từ với chunk. Câu không qua thì sinh lại câu đó (không sinh lại cả bài). Bài có tỉ lệ câu bị loại cao thì đánh `confidence=LOW` và hiển thị nhãn. |
| E4  | **Câu hỏi lặp** trong bài, giữa các bài, giữa các lần tạo lại. | `Question.contentHash` = hash của đề chuẩn hoá cộng đáp án, kèm unique theo `(courseId, contentHash)`. Mỗi `conceptId` tối đa ⚙ 3 câu trong khoá. Prompt chương nhận danh sách đề đã có (như `existingLessonTitles` hiện tại).                                                                                                     |
| E5  | **Người dùng nhảy tới chương chưa sinh (D1).**                 | `Unit.status` khác `READY` thì `GET /units/:id` trả `202` kèm vị trí trong hàng đợi, đồng thời enqueue với ưu tiên cao. UI hiện guidebook (có sẵn từ pha 1) trong lúc chờ.                                                                                                                                                         |
| E6  | **Job chương lỗi hoặc treo.**                                  | Mỗi chương là một job độc lập, có retry và backoff, timeout `AI_JOB_TIMEOUT_MS`. Lỗi thì `Unit.status=FAILED` kèm nút thử lại, không ảnh hưởng chương khác. Job idempotent theo `unitId`: sinh lại thì xoá bài cũ của chương trong cùng transaction.                                                                               |
| E7  | **Sửa hay tạo lại bài khi đã có tiến độ.**                     | Khoá câu hỏi theo id ổn định. Câu bị xoá thì `CardSchedule`/`MistakeItem` cascade. Câu mới bắt đầu từ đầu. `LessonMastery` giữ nguyên nhưng ⚙ giảm `halfLife` một nửa.                                                                                                                                                             |
| E8  | **Chi phí vượt kiểm soát.**                                    | Ước tính token trước khi enqueue. Có `AI_JOB_MAX_COST_USD` cho mỗi chương. Sinh nền tối đa 2 chương. Hạn mức theo ngày. Dashboard admin theo dõi chi phí mỗi khoá (đã có `GenerationRun`).                                                                                                                                         |
| E9  | **Ngôn ngữ trộn Việt và Anh.**                                 | `Course.language` quyết định ngôn ngữ đầu ra. Thuật ngữ gốc được giữ trong `Concept.aliases`.                                                                                                                                                                                                                                      |
| E10 | **Khoá cũ (lesson phẳng).**                                    | Migration tạo một `Unit` mặc định cho mỗi khoá cũ và gán mọi bài vào đó. API `path` vẫn chạy. Không sinh lại tự động.                                                                                                                                                                                                              |
| E11 | **Chấm câu tự luận ngắn.**                                     | Giữ cách chấm hiện có, không chấm bằng AI lúc chạy để tiết kiệm. ⚙ Có nút "Tôi trả lời đúng" để người học tự đánh dấu, ghi lại cho kiểm duyệt.                                                                                                                                                                                     |
| E12 | **Chia sẻ khoá học.**                                          | Nội dung (Unit, Lesson, Question, Concept) thuộc về khoá. Tiến độ, mastery, mistakes, tim thuộc về từng người. Chương chưa sinh do chủ khoá trả quota, không tính vào quota người được chia sẻ.                                                                                                                                    |

## 6. Thứ tự triển khai phần lõi (trước khi làm lại UI)

Mỗi giai đoạn là một hoặc vài PR, có migration, contracts (`contracts:hash`) và test. UI giai đoạn này chỉ ở mức vừa đủ để dùng thử.

1. **G1 — Nền dữ liệu chương:** `Unit`, `Lesson.unitId`, `Concept`, migration khoá cũ (E10), API `GET /courses/:id/path`.
2. **G2 — Pipeline hai pha:** `GENERATE_OUTLINE` (chương, khái niệm, guidebook, outline phân cấp E1/E2), `GENERATE_UNIT` độc lập (E5, E6), tiến trình theo phần, hạn mức theo ngày `UNITS_GENERATED`.
3. **G3 — Dạng bài mới và chất lượng:** `Question.payload` cùng zod, `MATCHING`/`ORDERING`/ngân hàng từ cho `FILL_BLANK`, validator mới (E3), `contentHash` chống lặp (E4), `source` trong `/exercise/check`.
4. **G4 — Ghi nhớ:** `MistakeItem` và API lỗi sai, `LessonMastery` cùng độ nứt, mốc thành thạo chương.
5. **G5 — Game hoá lõi:** đóng băng chuỗi, `UserPrefs` (khoá đang học, mục tiêu phút).
6. **G6 — Đặc tả UI mới** dựa trên API G1–G5, rồi bắt đầu làm lại giao diện.

Làm sau UI (P1/P2), theo thứ tự đề xuất: AI Tutor (kèm hạn mức `TUTOR_MESSAGES`), Ôn hôm nay hợp nhất, thẻ thuật ngữ tự động, tim và XP nhân, nhiệm vụ, rương, gợi ý ngữ cảnh, độ khó, `PASSAGE_CHOICE`, nhập từ link, nhắc học theo giờ, thống kê, bookmark, OCR trên web.

## 7. Để lại cho người xây

- Tên chính xác các trường hay endpoint có thể đổi theo quy ước của codebase. Ý nghĩa thì giữ.
- Các con số đánh ⚙ (hạn mức, half-life, tỉ lệ độ khó, số chương sinh nền) đặt trong config, chỉnh lại sau khi đo thực tế.
- Prompt mới phải đánh version (`outline@3`, `unit@1`) như quy ước hiện có, và có bộ fixture `LLM_MODE=mock`.
- Không có Docker trên máy dev hiện tại. Integration test và migration phải chạy trên CI.
