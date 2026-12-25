<p align="center">
  <img src="apps/mobile/assets/logo/learn-logo.svg" alt="LEARN" width="160" />
</p>

<h1 align="center">LEARN</h1>

<p align="center"><b>Learning Enhancement and Adaptive Resource Navigator</b><br/>
Biến tài liệu của bạn thành bài học, bài tập và flashcard, rồi nhắc ôn đúng lúc.</p>

---

## Giới thiệu

Sinh viên có rất nhiều tài liệu (PDF, slide, ảnh chụp bài giảng) nhưng thiếu một cách học và ôn có hệ thống. LEARN giải quyết việc đó:

1. **Tải tài liệu lên** (PDF, ảnh): app trích chữ, kể cả từ ảnh chụp nhờ OCR trên máy.
2. **AI dựng khoá học**: chia thành bài học, sinh bài tập và chấm điểm.
3. **AI sinh flashcard** từ tài liệu; người học duyệt thẻ nháp trước khi đưa vào bộ thẻ.
4. **Ôn tập theo lặp lại ngắt quãng (SRS, SM-2)**: mỗi ngày app chỉ đưa những thẻ sắp quên, kèm thông báo nhắc ôn.
5. **Kiểm chứng được**: mỗi thẻ và câu hỏi AI tạo kèm câu trích nguyên văn từ tài liệu nguồn.
6. **Ôn rảnh tay**: app đọc thẻ, nghe bạn trả lời bằng giọng nói và ghi mức nhớ theo lời bạn chấm.
7. **Giữ động lực**: chuỗi ngày học và thông báo nhắc ôn đúng giờ bạn chọn.
8. **Học được khi mất mạng**: bài và thẻ đã mở được lưu trên máy; kết quả ôn tự gửi khi có mạng lại, kể cả lúc app chạy nền.

Có hai ứng dụng dùng chung một máy chủ:

|                            | Nền tảng                           | Dành cho                                   |
| -------------------------- | ---------------------------------- | ------------------------------------------ |
| **Mobile** (`apps/mobile`) | Android, iOS (Expo / React Native) | Học hằng ngày, ôn tập, chụp tài liệu       |
| **Web** (`apps/web`)       | Trình duyệt (Next.js)              | Soạn và quản lý khoá học trên màn hình lớn |

Tài khoản: đăng ký bằng email, **xác minh bằng mã 6 số gửi qua email**, quên mật khẩu bằng mã, xoá tài khoản ngay trong app. Chính sách quyền riêng tư: `/privacy` trên web.

## Kiến trúc

```mermaid
flowchart LR
    M["📱 Mobile<br/>Expo / React Native"]
    W["💻 Web<br/>Next.js"]
    C{{"Caddy<br/>HTTPS"}}
    API["API<br/>NestJS :4000"]
    WEB["Web server<br/>:3000"]
    WK["Worker<br/>BullMQ"]
    PG[("PostgreSQL<br/>Prisma")]
    R[("Redis<br/>hàng đợi · rate limit · OTP")]
    S3[("MinIO / S3<br/>tài liệu")]
    LLM(["Nhà cung cấp LLM"])
    MAIL(["Gmail SMTP"])

    M -->|/api/v1| C
    W --> C
    C -->|/api/*| API
    C -->|/learn-documents/*| S3
    C -->|còn lại| WEB
    API --> PG
    API --> R
    API --> MAIL
    R -->|job| WK
    WK --> PG
    WK --> S3
    WK --> LLM
```

- **API và worker là hai tiến trình riêng**: việc nặng (trích chữ, gọi AI) chạy nền trong worker, API trả lời nhanh.
- **Hợp đồng dữ liệu dùng chung**: mọi schema request/response viết bằng Zod trong `packages/contracts`. API, web và mobile cùng import nên không lệch kiểu. App mobile so `CONTRACTS_HASH` với `GET /api/v1/meta` để biết mình có đang dùng schema cũ hơn máy chủ không.
- **Triển khai**: một máy EC2 (AWS, Sydney) chạy Docker Compose (`infra/onebox`). Merge vào `main` thì GitHub Actions build image, chạy migration và deploy.

### Luồng chính

**Tải tài liệu → AI dựng khoá học** (việc nặng chạy nền; mobile nhận tiến độ trực tiếp qua SSE và hỏi lại định kỳ khi stream đứt, web hỏi lại định kỳ):

```mermaid
sequenceDiagram
    autonumber
    actor U as Người học
    participant App as Mobile / Web
    participant API
    participant S3 as MinIO / S3
    participant Q as Redis (BullMQ)
    participant WK as Worker
    participant AI as LLM

    U->>App: Chọn PDF / chụp ảnh
    alt Mobile
        Note over App: Trích chữ PDF và OCR ảnh (ML Kit) ngay trên máy
        App->>API: POST /courses/:id/documents/text (chỉ gửi chữ)
    else Web
        App->>API: POST /courses/:id/documents/upload-url
        API-->>App: URL ký sẵn
        App->>S3: PUT file
        App->>API: POST /documents/:id/confirm
        API->>Q: job trích chữ
        Q->>WK: xử lý
        WK->>S3: đọc file
        WK->>WK: trích chữ, chia đoạn
    end
    U->>App: Tạo bài học
    App->>API: POST /courses/:id/generate-lessons
    API->>Q: job sinh bài học
    Q->>WK: xử lý
    WK->>AI: prompt + nội dung tài liệu
    AI-->>WK: bài học, bài tập
    WK->>WK: đối chiếu câu trích với tài liệu
    WK->>API: lưu kết quả (PostgreSQL), báo tiến độ qua Redis
    API-->>App: tiến độ job (SSE hoặc hỏi lại định kỳ)
    App-->>U: Khoá học sẵn sàng
```

**Đăng ký và xác minh email:**

```mermaid
sequenceDiagram
    autonumber
    actor U as Người dùng
    participant App
    participant API
    participant R as Redis
    participant M as Gmail SMTP

    U->>App: Email, mật khẩu, tên
    App->>API: POST /auth/register
    API->>R: lưu SHA-256(mã 6 số), hết hạn 15 phút
    API->>M: gửi thư chứa mã
    API-->>App: phiên đăng nhập (email chưa xác minh)
    App-->>U: Màn "Xác minh email"
    U->>App: Nhập mã
    App->>API: POST /auth/verify-email
    alt mã đúng
        API-->>App: emailVerifiedAt
        App-->>U: Vào app
    else sai quá 5 lần
        API->>R: huỷ mã
        App-->>U: Xin mã mới
    end
```

**Ôn tập lặp lại ngắt quãng (SM-2):**

```mermaid
flowchart TD
    A[Thông báo nhắc ôn] --> B[Mở màn Ôn tập]
    B --> C{Còn thẻ đến hạn?}
    C -- Không --> Z[Xong hôm nay · cộng chuỗi ngày]
    C -- Có --> D[Hiện mặt trước]
    D --> E[Lật thẻ, tự chấm: Quên · Khó · Được · Dễ]
    E --> F[SM-2 tính khoảng cách + hệ số dễ mới]
    F --> G[Lưu lịch ôn kế tiếp]
    G --> C
    E -. mất mạng .-> H[(Lưu trên máy)] -. có mạng lại .-> F
```

**Từ commit tới staging:**

```mermaid
flowchart LR
    PR[Pull request] --> CI{CI theo app<br/>lint · typecheck · test}
    CI -- xanh --> MG[Merge vào main]
    MG --> B[Build image API / worker / web<br/>đẩy lên ECR]
    B --> MI[Chạy migration]
    MI --> D[Deploy qua SSM lên EC2<br/>Docker Compose]
    D --> H[Kiểm tra /health/ready]
```

## Ảnh màn hình

| Đăng ký & xác minh                        | Trang chủ                                     | Tạo khoá học                               |
| ----------------------------------------- | --------------------------------------------- | ------------------------------------------ |
| ![](docs/images/screens/verify-email.png) | ![](docs/images/screens/home.png)             | ![](docs/images/screens/create-course.png) |
| **Bài học**                               | **Flashcard AI**                              | **Ôn tập**                                 |
| ![](docs/images/screens/lesson.png)       | ![](docs/images/screens/flashcard-drafts.png) | ![](docs/images/screens/review.png)        |
| **Tiến độ**                               | **Bạn học**                                   | **Offline**                                |
| ![](docs/images/screens/progress.png)     | ![](docs/images/screens/friends.png)          | ![](docs/images/screens/offline.png)       |

## Cấu trúc mã nguồn

```
apps/
  api/        NestJS REST API, tiền tố /api/v1
    src/domains/   auth, courses, documents, learning, flashcards, reviews,
                   gamification, subscriptions, ai, feedback, admin
                   (mỗi domain: application/ = nghiệp vụ, infrastructure/ = DB/Redis,
                    presentation/ = controller)
    src/core/      bảo mật (JWT, rate limit, phân quyền), SRS (SM-2), xử lý lỗi
    src/infra/     Prisma, Redis, gửi mail (SMTP)
  worker/     Tiến trình nền: trích chữ tài liệu, sinh khoá học / flashcard bằng LLM
  compute/    Dịch vụ gọi LLM tách riêng (cổng 4500, xác thực bằng COMPUTE_TOKEN)
  web/        Next.js (App Router); src/app = route, src/features = tính năng
  mobile/     Expo Router; src/app = màn hình, src/features = tính năng,
              src/lib = API client, offline cache (SQLite), thông báo
packages/
  contracts/  Schema Zod dùng chung (nguồn sự thật cho API ↔ client)
  db/         Prisma schema, migration, seed
  ai/         Lớp gọi nhà cung cấp LLM (OpenAI, Gemini, Anthropic, ...) và prompt
  config/     ESLint, Prettier, tsconfig dùng chung
infra/        Dockerfile, Docker Compose (local, sandbox, onebox staging), Caddy
scripts/      Deploy, sandbox, công cụ contracts
docs/         STRUCTURE.md, lưu trữ kế hoạch cũ (archive/), ghi chú di chuyển (migration/)
```

Mỗi app có `AGENTS.md` và `README.md` riêng với quy ước chi tiết.

## Cách dùng

### Dùng thử app

- **Web**: mở địa chỉ staging của nhóm, đăng ký bằng email thật, nhập mã trong thư.
- **Android**: cài bản thử nghiệm qua link Closed Testing trên Google Play (nhóm gửi), hoặc file APK từ workflow `mobile-apk`.
- **Không có mạng**: cần đăng nhập một lần khi có mạng. Sau đó vào khoá học, bấm biểu tượng tải về cạnh nút **Học khoá này** để học, luyện tập và chấm bài offline; bộ thẻ tạo, sửa, ôn được ngay. Có mạng lại thì app tự gửi.

### Chạy để phát triển

Cần Node 22+, npm và Docker.

```sh
# 1. Cài một lần ở thư mục gốc (một package-lock.json cho cả repo)
npm ci
npm run db:generate

# 2. Bật PostgreSQL, Redis, MinIO
docker compose -f infra/docker-compose.yml up -d

# 3. Tạo apps/api/.env từ infra/onebox/.env.example (DATABASE_URL, REDIS_URL, JWT, ...)
#    MAIL_MODE=log: thư (mã xác minh, mã đặt lại) chỉ in ra log, không gửi thật.
#    LLM_MODE=mock: không gọi AI thật.
npm run db:migrate
npm run db:seed

# 4. Chạy API + worker
npm run dev

# 5. Web hoặc mobile (terminal khác)
npm run dev:web
npm run dev:mobile          # quét QR bằng Expo Go / dev build
```

App mobile đọc địa chỉ API từ `EXPO_PUBLIC_API_URL` trong `apps/mobile/.env`. Chạy trên điện thoại thật thì đặt IP LAN của máy, ví dụ `http://192.168.1.10:4000`. Không cần backend: `npm run mock -w apps/mobile` chạy API giả.

Gửi email thật: đặt `MAIL_MODE=smtp`, `SMTP_URL=smtps://user%40gmail.com:<app-password>@smtp.gmail.com:465`, `MAIL_FROM`. Không commit file `.env`.

### Kiểm tra trước khi mở PR

```sh
# Backend (ở gốc)
npm run lint && npm run typecheck && npm test && npm run test:tooling && npm run build

# Web / mobile
npm run lint -w apps/web && npm run typecheck -w apps/web
npm run lint -w apps/mobile && npm run typecheck -w apps/mobile && npm test -w apps/mobile
```

Sửa `packages/contracts` thì chạy `npm run contracts:hash` và giữ tương thích ngược: app đã cài vẫn gọi máy chủ mới.

### Build app mobile

```sh
cd apps/mobile
eas build -p android --profile preview      # APK cài thử
eas build -p android --profile production   # .aab nộp Google Play
```

Các profile trong `eas.json` đặt sẵn `EXPO_PUBLIC_API_URL` trỏ staging. `versionCode` tự tăng mỗi lần build production.

## Tài liệu thêm

- `docs/STRUCTURE.md`: quy ước cấu trúc backend.
- `apps/mobile/docs/STORE_READINESS_ROADMAP.md`: tiến độ và việc còn mở. Kế hoạch cũ: `docs/archive/`.
- `infra/aws/README.md`: hạ tầng AWS, quy trình deploy staging.
- Sandbox tích hợp cô lập (DB/cổng riêng, không đụng dữ liệu thật): `npm run sandbox:up`, `npm run build`, `npm run sandbox:verify`, `npm run sandbox:stop`.
