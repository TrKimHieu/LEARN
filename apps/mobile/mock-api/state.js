'use strict';
/**
 * Trạng thái trong bộ nhớ của API mock: dữ liệu seed + "đồng hồ" đẩy tài liệu và AI Job qua các
 * trạng thái theo thời gian. Mọi thứ mất khi tắt server (hoặc gọi `POST /__mock/reset`).
 */
const { randomUUID } = require('./uuid');
const { buildChunks, buildLessons } = require('./content');

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const iso = (ms) => new Date(ms).toISOString();

/** Tên chứa các từ này → tài liệu trích xuất thất bại / AI Job thất bại (để thử trạng thái lỗi). */
const FAIL_PATTERN = /l[oỗ]i|loi|fail|error/i;

const LIMITS = { COURSES_CREATED: 50, DOCUMENTS_UPLOADED: 100 };
const CREDIT_COSTS = { COURSE: 5000, UNIT: 3000, FLASHCARDS: 2000 };
const CREDIT_PACKAGES = [
  { code: 'P20', credits: 20000, amountVnd: 20000 },
  { code: 'P50', credits: 55000, amountVnd: 50000 },
  { code: 'P100', credits: 120000, amountVnd: 100000 },
  { code: 'P200', credits: 260000, amountVnd: 200000 },
];

function makeUser(email, displayName, role, password, now) {
  return {
    id: randomUUID(),
    email,
    displayName,
    role,
    locale: 'vi',
    emailVerifiedAt: iso(now - 30 * DAY),
    createdAt: iso(now - 30 * DAY),
    password,
  };
}

function createState(options = {}) {
  const now = options.now ?? Date.now();
  const state = {
    options: { jobMs: 6000, ...options },
    users: new Map(),
    refreshTokens: new Map(),
    resetTokens: new Map(),
    courses: [],
    documents: [],
    lessons: [],
    units: [], // chương của khoá; khoá không có chương nào thì cả khoá là một chương
    submissions: [],
    progress: new Map(), // `${userId}:${lessonId}` → { status, bestScore }
    jobs: [],
    audit: [],
    credits: new Map(), // userId → { balance, transactions }
    creditOrders: [],
    mistakes: new Map(), // `${userId}:${questionId}` → { wrongCount, correctStreak, lastWrongAt, resolved }
  };

  const demo = makeUser('demo@learn.ai', 'Học viên Demo', 'LEARNER', 'Demo@12345', now);
  const admin = makeUser('admin@learn.ai', 'Quản trị viên', 'ADMIN', 'Admin@12345', now);
  for (const u of [demo, admin]) {
    state.users.set(u.id, u);
    state.credits.set(u.id, { balance: 30000, transactions: [] });
  }

  seedWebCourse(state, demo, now);

  // Khóa 1 (cùng tên với dữ liệu seed của backend thật, để e2e chạy được trên mock): đủ bài học, bài tập và lịch sử làm bài.
  const git = addCourse(state, demo.id, 'Lập trình TypeScript', 'Từ kiểu dữ liệu cơ bản tới generics.', now - 10 * DAY);
  const gitDoc = addDocument(state, git, 'typescript-co-ban.md', 'text/markdown', 5442, now - 10 * DAY);
  gitDoc.status = 'EXTRACTED';
  gitDoc.pageCount = 6;
  gitDoc.chunks = buildChunks(gitDoc.id, gitDoc.filename, 6);
  gitDoc.chunkCount = gitDoc.chunks.length;
  const gitLessons = buildLessons(
    'TypeScript',
    'MEDIUM',
    gitDoc.chunks.map((c) => c.id),
  ).map((l) => ({ ...l, courseId: git.id }));
  state.lessons.push(...gitLessons);
  setProgress(state, demo.id, gitLessons[0].id, 'COMPLETED', 80);
  setProgress(state, demo.id, gitLessons[1].id, 'IN_PROGRESS', null);
  [
    [gitLessons[0], 80, 3 * DAY],
    [gitLessons[0], 60, 2 * DAY],
    [gitLessons[0], 80, DAY],
  ].forEach(([lesson, score, ago], i) => {
    const ex = lesson.exercises[0];
    state.submissions.push({
      id: randomUUID(),
      userId: demo.id,
      courseId: git.id,
      lessonId: lesson.id,
      exerciseId: ex.id,
      attemptNo: i + 1,
      score,
      maxScore: 100,
      passed: score >= ex.passScore,
      createdAt: iso(now - ago),
    });
  });
  // Hai câu làm sai trong lịch sử trên, để có sẵn phiên Luyện lỗi sai.
  gitLessons[0].exercises[0].questions.slice(0, 2).forEach((q, i) =>
    state.mistakes.set(`${demo.id}:${q.id}`, { wrongCount: 2 - i, correctStreak: 0, lastWrongAt: iso(now - DAY), resolved: false }),
  );
  const okJob = addJob(state, git, demo, now - 10 * DAY + 5 * MIN, 'SUCCEEDED');
  okJob.progress = 100;
  okJob.materialized = true;

  // Khóa 2: có tài liệu, chưa có bài học — để thử luồng sinh bài bằng AI.
  const eng = addCourse(
    state,
    demo.id,
    'Tiếng Anh giao tiếp',
    'Mẫu câu thường dùng nơi công sở.',
    now - 2 * DAY,
  );
  const engDoc = addDocument(state, eng, 'english-office.pdf', 'application/pdf', 812_000, now - 2 * DAY);
  engDoc.status = 'EXTRACTED';
  engDoc.pageCount = 12;
  engDoc.chunks = buildChunks(engDoc.id, engDoc.filename, 8);
  engDoc.chunkCount = engDoc.chunks.length;
  const failed = addJob(state, eng, demo, now - 2 * DAY + 10 * MIN, 'FAILED');
  failed.error = {
    code: 'AI_GENERATION_TIMEOUT',
    message: 'Mô hình không phản hồi kịp thời gian cho phép.',
    detail: null,
  };
  state.audit.push({
    id: randomUUID(),
    actorEmail: admin.email,
    action: 'ai_job.retry',
    entityType: 'AIJob',
    entityId: failed.id,
    metadata: null,
    createdAt: iso(now - DAY),
  });

  return state;
}

/** Chương của khoá mẫu: đủ mọi trạng thái mà lộ trình có thể gặp. `scores[i]`: điểm bài i, null = đang học. */
const WEB_UNITS = [
  { title: 'Tổng quan về Web', status: 'READY', scores: [90, 100, 80], lessons: ['Internet và World Wide Web', 'Trình duyệt và máy chủ', 'Tên miền và DNS'] },
  { title: 'HTML', status: 'READY', scores: [90, 60, 30, null], lessons: ['Cấu trúc một trang HTML', 'Thẻ văn bản và liên kết', 'Hình ảnh và bảng', 'Biểu mẫu', 'HTML ngữ nghĩa'] },
  { title: 'CSS: bố cục Flexbox, Grid và thiết kế đáp ứng', status: 'READY', missing: 1, lessons: ['Bộ chọn và độ ưu tiên', 'Mô hình hộp', 'Flexbox', 'Grid'] },
  { title: 'JavaScript cơ bản', status: 'PENDING', lessons: ['Biến và kiểu dữ liệu', 'Hàm', 'Mảng và đối tượng', 'Vòng lặp'] },
  { title: 'DOM và sự kiện', status: 'FAILED', error: 'AI chưa tạo được bài cho chương này.', lessons: ['Cây DOM', 'Bắt sự kiện', 'Biểu mẫu và kiểm tra dữ liệu'] },
  { title: 'HTTP và API', status: 'GENERATING', stuck: true, lessons: ['Yêu cầu và phản hồi', 'REST', 'Gọi API bằng fetch'] },
  { title: 'Bảo mật Web', status: 'PENDING', lessons: ['XSS', 'CSRF', 'HTTPS'] },
];

function seedWebCourse(state, user, now) {
  const course = addCourse(state, user.id, 'IE104 - Internet và công nghệ Web', 'Từ HTML, CSS tới JavaScript và bảo mật.', now - 60 * MIN);
  const doc = addDocument(state, course, 'ie104-giao-trinh.pdf', 'application/pdf', 4_200_000, now - DAY);
  doc.status = 'EXTRACTED';
  doc.pageCount = 14;
  doc.chunks = buildChunks(doc.id, doc.filename, 14);
  doc.chunkCount = doc.chunks.length;
  WEB_UNITS.forEach((u, orderIndex) => {
    const unit = {
      id: randomUUID(),
      courseId: course.id,
      title: u.title,
      orderIndex,
      status: u.status,
      guidebookMd: guidebook(u),
      lessonTitles: u.lessons,
      generation:
        u.error || u.stuck || u.missing
          ? { progress: u.stuck ? 40 : 0, queued: false, stuck: Boolean(u.stuck), error: u.error ?? null, missing: u.missing ?? 0 }
          : null,
    };
    state.units.push(unit);
    if (u.status !== 'READY') return;
    const lessons = addUnitLessons(state, unit, 'MEDIUM');
    u.scores?.forEach((score, i) =>
      setProgress(state, user.id, lessons[i].id, score === null ? 'IN_PROGRESS' : 'COMPLETED', score),
    );
  });
}

const guidebook = (u) =>
  [`## ${u.title}`, '', 'Các ý cần nhớ:', '', ...u.lessons.map((t) => `- **${t}**`)].join('\n');

/** Thêm bài cho chương; `orderIndex` theo chương để bài luôn đúng thứ tự dù chương nào tạo trước. */
function addUnitLessons(state, unit, difficulty) {
  const chunkIds = state.documents.filter((d) => d.courseId === unit.courseId).flatMap((d) => d.chunks.map((c) => c.id));
  const from = unit.orderIndex * 2;
  const lessons = buildLessons(unit.title, difficulty, chunkIds.slice(from, from + 2), unit.lessonTitles).map((l, i) => ({
    ...l,
    courseId: unit.courseId,
    unitId: unit.id,
    orderIndex: unit.orderIndex * 100 + i,
  }));
  state.lessons.push(...lessons);
  return lessons;
}

function materializeUnit(state, job) {
  const unit = state.units.find((u) => u.id === job.unitId);
  if (unit.status === 'READY') {
    // Tạo nốt: mẫu không ghi tên bài hỏng nên bài mới đứng cuối chương.
    const own = state.lessons.filter((l) => l.unitId === unit.id);
    const [lesson] = addUnitLessons(state, { ...unit, lessonTitles: ['Thiết kế đáp ứng'] }, job.difficulty);
    lesson.orderIndex = Math.max(...own.map((l) => l.orderIndex)) + 1;
  } else addUnitLessons(state, unit, job.difficulty);
  Object.assign(unit, { status: 'READY', generation: null });
  job.materialized = true;
}

const MATERIALIZE = {
  GENERATE_LESSONS: materializeLessons,
  GENERATE_FLASHCARDS: materializeDrafts,
  GENERATE_UNIT: materializeUnit,
};

function addCourse(state, userId, title, description, now) {
  const course = {
    id: randomUUID(),
    userId,
    title,
    description,
    language: 'vi',
    status: 'READY',
    createdAt: iso(now),
    updatedAt: iso(now),
  };
  state.courses.push(course);
  return course;
}

function addDocument(state, course, filename, mimeType, sizeBytes, now) {
  const doc = {
    id: randomUUID(),
    courseId: course.id,
    userId: course.userId,
    filename,
    mimeType,
    sizeBytes,
    status: 'PENDING',
    pageCount: null,
    chunkCount: 0,
    errorMessage: null,
    createdAt: iso(now),
    confirmedAtMs: now,
    chunks: [],
  };
  state.documents.push(doc);
  return doc;
}

function addJob(state, course, user, nowMs, status = 'QUEUED', type = 'GENERATE_LESSONS') {
  const finished = status !== 'QUEUED' && status !== 'RUNNING';
  const job = {
    id: randomUUID(),
    courseId: course.id,
    userId: user.id,
    documentId: null,
    type,
    status,
    progress: finished ? 0 : 0,
    progressLabel: null,
    error: null,
    queuedAt: iso(nowMs),
    queuedAtMs: nowMs,
    startedAt: finished ? iso(nowMs + 1000) : null,
    finishedAt: finished ? iso(nowMs + 7000) : null,
    attempt: 1,
    inputParams: { difficulty: 'MEDIUM', language: course.language },
    runs: finished
      ? [
          {
            id: randomUUID(),
            step: 'plan',
            model: 'mock-model',
            inputTokens: 1800,
            outputTokens: 420,
            latencyMs: 2100,
            createdAt: iso(nowMs + 2000),
          },
        ]
      : [],
    materialized: false,
    difficulty: 'MEDIUM',
  };
  state.jobs.push(job);
  return job;
}

function setProgress(state, userId, lessonId, status, bestScore) {
  state.progress.set(`${userId}:${lessonId}`, { status, bestScore });
}

function getProgress(state, userId, lessonId) {
  return state.progress.get(`${userId}:${lessonId}`) ?? { status: 'NOT_STARTED', bestScore: null };
}

/** Đẩy tài liệu và AI Job tới trạng thái đúng với thời điểm `now`. Gọi ở đầu mỗi request. */
function tick(state, now = Date.now()) {
  for (const doc of state.documents) {
    if (doc.status !== 'UPLOADED' && doc.status !== 'EXTRACTING') continue;
    const elapsed = now - doc.confirmedAtMs;
    if (elapsed >= state.options.jobMs / 2) {
      if (FAIL_PATTERN.test(doc.filename)) {
        doc.status = 'FAILED';
        doc.errorMessage = 'Không đọc được nội dung tệp (API mock: tên tệp chứa "lỗi").';
      } else {
        doc.status = 'EXTRACTED';
        doc.pageCount = 3 + (doc.filename.length % 12);
        doc.chunks = buildChunks(doc.id, doc.filename, 6);
        doc.chunkCount = doc.chunks.length;
      }
    } else if (elapsed >= 1000) {
      doc.status = 'EXTRACTING';
    }
  }

  for (const job of state.jobs) {
    if (job.status !== 'QUEUED' && job.status !== 'RUNNING') continue;
    const course = state.courses.find((c) => c.id === job.courseId)
      ?? (job.courseId ? undefined : { id: null, title: job.inputParams.title });
    const elapsed = now - job.queuedAtMs;
    const run = state.options.jobMs;
    if (elapsed < 1000) {
      job.status = 'QUEUED';
      job.progress = 0;
      job.progressLabel = 'Đang chờ trong hàng đợi';
    } else if (elapsed < 1000 + run) {
      job.status = 'RUNNING';
      job.startedAt ??= iso(job.queuedAtMs + 1000);
      job.progress = Math.min(95, Math.floor(((elapsed - 1000) / run) * 100));
      job.progressLabel =
        job.progress < 30 ? 'Đọc tài liệu' : job.progress < 70 ? 'Soạn bài học' : 'Tạo bài tập';
    } else if (course && FAIL_PATTERN.test(course.title)) {
      job.status = 'FAILED';
      job.finishedAt = iso(job.queuedAtMs + 1000 + run);
      job.error = {
        code: 'AI_GENERATION_FAILED',
        message: 'AI giả được cấu hình để thất bại (tên khóa học có chữ "lỗi").',
        detail: null,
      };
    } else {
      job.status = 'SUCCEEDED';
      job.progress = 100;
      job.progressLabel = 'Hoàn tất';
      job.finishedAt = iso(job.queuedAtMs + 1000 + run);
      job.runs = [
        {
          id: randomUUID(),
          step: 'generate-lessons',
          model: 'mock-model',
          inputTokens: 2400,
          outputTokens: 1300,
          latencyMs: run,
          createdAt: job.finishedAt,
        },
      ];
      if (!job.materialized && course) MATERIALIZE[job.type](state, job, course);
    }
  }
}

function materializeDrafts(state, job, course) {
  const count = job.inputParams?.count ?? 10;
  const createdAt = new Date().toISOString();
  for (let i = 1; i <= Math.min(count, 5); i++) {
    (state.flashcardDrafts ??= []).push({
      id: randomUUID(), courseId: course.id, aiJobId: job.id, userId: job.userId,
      front: `${course.title}: khái niệm ${i}?`, back: `Giải thích mẫu cho khái niệm ${i} (AI giả).`, sourceQuote: `Đoạn mẫu số ${i} trong tài liệu.`, createdAt,
    });
  }
  job.materialized = true;
}

function materializeLessons(state, job, course) {
  const chunkIds = state.documents
    .filter((d) => d.courseId === course.id && d.status === 'EXTRACTED')
    .flatMap((d) => d.chunks.map((c) => c.id));
  const base = state.lessons.filter((l) => l.courseId === course.id).length;
  const fresh = buildLessons(course.title, job.difficulty, chunkIds).map((l, i) => ({
    ...l,
    courseId: course.id,
    orderIndex: base + i,
  }));
  state.lessons.push(...fresh);
  job.materialized = true;
  course.status = 'READY';
  course.updatedAt = new Date().toISOString();
}

module.exports = {
  CREDIT_COSTS,
  CREDIT_PACKAGES,
  LIMITS,
  FAIL_PATTERN,
  createState,
  addCourse,
  addDocument,
  addJob,
  tick,
  setProgress,
  getProgress,
  iso,
  DAY,
};
