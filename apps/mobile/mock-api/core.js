'use strict';
/**
 * API mock của LEARN cho app mobile: cùng đường dẫn, cùng dạng dữ liệu (xem `src/contracts/`) với
 * `apps/api` của repo LEARN_website, nhưng chạy trong bộ nhớ, không cần Docker/Postgres/Redis.
 * Chỉ để làm giao diện và thử luồng — KHÔNG phải backend thật, không bảo mật gì cả.
 */
const { randomUUID } = require('./uuid');
const { LIMITS, CREDIT_COSTS, CREDIT_PACKAGES, createState, addCourse, addDocument, addJob, tick, setProgress, getProgress, iso, DAY } = require('./state');

/** Đọc từ workspace `packages/contracts` nên luôn khớp schema hiện tại. Là TS source: chạy bằng `tsx` (`npm run mock`), Metro hoặc Jest, không chạy bằng `node` thuần. */
const {
  CONTRACTS_HASH, importTextDocumentSchema, submitReviewSchema, REVIEW_QUEUE_LIMIT,
  createDeckSchema, patchDeckSchema, createFlashcardSchema, patchFlashcardSchema, submitFlashcardReviewSchema,
  generateFlashcardsSchema, generateFlashcardsFromTextSchema, patchFlashcardDraftSchema, acceptFlashcardDraftsSchema, submitFeedbackSchema, changePasswordSchema,
  patchMeSchema, recordReadingSchema, updateUserPrefsSchema, saveBookmarkSchema, createReportSchema, patchCourseSchema, practiceMistakeSchema,
} = require('@learn/contracts');
const MIN_MOBILE_VERSION = '1.0.0';
const ACCESS_TTL_MS_DEFAULT = 15 * 60_000;

class HttpError extends Error {
  constructor(status, code, detail, meta) {
    super(detail);
    this.status = status;
    this.code = code;
    this.meta = meta;
  }
}
const notFound = (what = 'Không tìm thấy dữ liệu.') => new HttpError(404, 'NOT_FOUND', what);
const unauth = (d = 'Cần đăng nhập.') => new HttpError(401, 'UNAUTHENTICATED', d);
const bad = (d) => new HttpError(422, 'VALIDATION_FAILED', d);

const TITLES = {
  400: 'Bad Request', 401: 'Unauthorized', 402: 'Payment Required', 403: 'Forbidden', 404: 'Not Found',
  409: 'Conflict', 413: 'Payload Too Large', 422: 'Unprocessable Entity', 500: 'Internal Server Error',
};

function createMockApi(options = {}) {
  let state = createState(options);
  const reviewState = new Map();
  const prefs = new Map(); // userId → phần người dùng đã đổi
  const accessTtl = options.accessTtlMs ?? ACCESS_TTL_MS_DEFAULT;
  const log = options.log ?? (() => {});

  // ── Token ────────────────────────────────────────────────────────────────
  const issueAccess = (user) => `mock.${user.id}.${Date.now() + accessTtl}.${randomUUID().slice(0, 8)}`;
  function issueSession(user) {
    const refreshToken = `mock-refresh-${randomUUID()}`;
    state.refreshTokens.set(refreshToken, { userId: user.id, used: false });
    return { user: publicUser(user), accessToken: issueAccess(user), refreshToken };
  }
  function authenticate(req) {
    const header = req.headers.authorization ?? '';
    const [, token] = header.match(/^Bearer (.+)$/) ?? [];
    const [prefix, userId, exp] = (token ?? '').split('.');
    if (prefix !== 'mock' || !userId || Number(exp) < Date.now()) throw unauth('Phiên đăng nhập đã hết hạn.');
    const user = state.users.get(userId);
    if (!user) throw unauth();
    return user;
  }
  const requireAdmin = (user) => {
    if (user.role !== 'ADMIN') throw new HttpError(403, 'FORBIDDEN', 'Chỉ quản trị viên được truy cập.');
  };

  // ── Hình dữ liệu ─────────────────────────────────────────────────────────
  const publicUser = ({ password: _p, ...rest }) => rest;
  /** Mã OTP xác minh email của server giả (server thật gửi qua thư). */
  const MOCK_OTP = '123456';
  const ownCourse = (user, id) => {
    const c = state.courses.find((x) => x.id === id && (x.userId === user.id || user.role === 'ADMIN'));
    if (!c) throw notFound('Không tìm thấy khóa học.');
    return c;
  };
  // Chia sẻ khoá: người vào bằng link chỉ đọc được, sửa thì như không thấy khoá (giống máy chủ thật).
  const shareLinks = new Map();
  const courseMembers = new Map();
  const membersOf = (id) => courseMembers.get(id) ?? [];
  const isMember = (user, c) => membersOf(c.id).some((m) => m.userId === user.id);
  // Chặn: `${người chặn}:${người bị chặn}` → thời điểm.
  const blocks = new Map();
  const blockedBetween = (a, b) => blocks.has(`${a}:${b}`) || blocks.has(`${b}:${a}`);
  const readCourse = (user, id) => {
    const c = state.courses.find((x) => x.id === id);
    return c && isMember(user, c) ? c : ownCourse(user, id);
  };
  const accessOf = (user, c) =>
    isMember(user, c)
      ? { access: 'VIEWER', ownerName: state.users.get(c.userId)?.displayName ?? '' }
      : { access: 'OWNER', ownerName: null };
  const courseLessons = (courseId) =>
    state.lessons.filter((l) => l.courseId === courseId).sort((a, b) => a.orderIndex - b.orderIndex);
  const ownLesson = (user, lessonId, courseId) => {
    const l = state.lessons.find((x) => x.id === lessonId && (!courseId || x.courseId === courseId));
    if (!l) throw notFound('Không tìm thấy bài học.');
    readCourse(user, l.courseId);
    return l;
  };
  const lessonSummary = (user, l) => {
    const p = getProgress(state, user.id, l.id);
    return {
      id: l.id, title: l.title, orderIndex: l.orderIndex, status: l.status,
      exerciseCount: l.exercises.length, confidence: l.confidence,
      progressStatus: p.status, bestScore: p.bestScore,
    };
  };
  const lessonRead = (user, l) => {
    const p = getProgress(state, user.id, l.id);
    return {
      id: l.id, title: l.title, summary: l.summary, contentMd: l.contentMd,
      estimatedMinutes: l.estimatedMinutes, orderIndex: l.orderIndex, status: l.status,
      sourceChunkIds: l.chunkIds, confidence: l.confidence, editedByUserAt: l.editedByUserAt,
      progress: { status: p.status, bestScore: p.bestScore },
    };
  };
  const courseCounts = (user, c) => {
    const lessons = courseLessons(c.id);
    const done = lessons.filter((l) => getProgress(state, user.id, l.id).status === 'COMPLETED').length;
    return { lessons, done };
  };
  const courseSummary = (user, c) => {
    const { lessons, done } = courseCounts(user, c);
    return {
      id: c.id, title: c.title, description: c.description, language: c.language,
      status: lessons.length ? 'READY' : 'DRAFT',
      progress: { completed: done, total: lessons.length },
      documentCount: state.documents.filter((d) => d.courseId === c.id).length,
      lessonCount: lessons.length, updatedAt: c.updatedAt, code: c.code ?? null, coverImage: c.coverImage ?? null,
      ...accessOf(user, c),
    };
  };
  const courseDetail = (user, c) => {
    const { lessons, done } = courseCounts(user, c);
    const scores = lessons.map((l) => getProgress(state, user.id, l.id).bestScore).filter((s) => s !== null);
    return {
      id: c.id, title: c.title, description: c.description, language: c.language,
      status: lessons.length ? 'READY' : 'DRAFT', createdAt: c.createdAt, updatedAt: c.updatedAt, code: c.code ?? null, coverImage: c.coverImage ?? null,
      stats: {
        completedLessons: done, totalLessons: lessons.length,
        averageScore: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null,
      },
      ...accessOf(user, c), ownerId: isMember(user, c) ? c.userId : null, ownerHidden: !isMember(user, c) && Boolean(c.ownerHiddenAt),
    };
  };
  const documentList = (d) => ({
    id: d.id, filename: d.filename, mimeType: d.mimeType, sizeBytes: d.sizeBytes, status: d.status,
    pageCount: d.pageCount, chunkCount: d.chunkCount, errorMessage: d.errorMessage, createdAt: d.createdAt,
  });
  const jobSummary = (j) => ({
    id: j.id, courseId: j.courseId, documentId: j.documentId, type: j.type, status: j.status,
    progress: j.progress, progressLabel: j.progressLabel, error: j.error,
    queuedAt: j.queuedAt, startedAt: j.startedAt, finishedAt: j.finishedAt,
  });
  const adminJob = (j) => {
    const course = state.courses.find((c) => c.id === j.courseId);
    const owner = state.users.get(j.userId);
    return { ...jobSummary(j), courseTitle: course?.title ?? (j.courseId ? '(đã xoá)' : 'Thẻ từ tài liệu'), requesterEmail: owner?.email ?? '' };
  };

  // ── Hạn mức ──────────────────────────────────────────────────────────────
  const monthStart = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
  function usageFor(user) {
    const since = monthStart();
    const used = {
      COURSES_CREATED: [state.courses.filter((c) => c.userId === user.id).length, 'lifetime'],
      DOCUMENTS_UPLOADED: [state.documents.filter((d) => d.userId === user.id && d.confirmedAtMs >= since).length, 'month'],
    };
    return Object.fromEntries(Object.entries(used).map(([k, [n, window]]) => [k, { used: n, limit: LIMITS[k], window }]));
  }
  function checkQuota(user, metric) {
    const u = usageFor(user)[metric];
    if (u.limit !== null && u.used >= u.limit) {
      throw new HttpError(402, 'QUOTA_EXCEEDED', 'Bạn đã chạm giới hạn.', { metric, limit: u.limit, used: u.used });
    }
  }

  function moveCredits(user, type, amount, note) {
    const account = state.credits.get(user.id);
    if (account.balance + amount < 0) {
      throw new HttpError(402, 'INSUFFICIENT_CREDITS', `Cần ${(-amount).toLocaleString('vi-VN')} credit, bạn còn ${account.balance.toLocaleString('vi-VN')}.`, { required: -amount, balance: account.balance });
    }
    account.balance += amount;
    account.transactions.unshift({ id: randomUUID(), type, amount, balanceAfter: account.balance, note, createdAt: iso(Date.now()) });
  }

  // ── Chấm bài ─────────────────────────────────────────────────────────────
  const norm = (s) => String(s).trim().toLowerCase();
  function gradeQuestion(q, a) {
    if (!a) return false;
    if (q.type === 'MULTIPLE_CHOICE') return a.optionId === q.key.optionId;
    if (q.type === 'TRUE_FALSE') return a.value === q.key.value;
    const t = norm(a.text ?? '');
    if (!t) return false;
    return q.key.acceptable.some((k) => (q.type === 'FILL_BLANK' ? t === norm(k) : t.includes(norm(k))));
  }
  // Như `nextMistake` của server: sai thì mở lại và xoá chuỗi, đúng 2 lần liên tiếp thì khép.
  function recordAnswer(user, questionId, isCorrect) {
    const id = `${user.id}:${questionId}`;
    const m = state.mistakes.get(id);
    if (!isCorrect) state.mistakes.set(id, { wrongCount: (m?.wrongCount ?? 0) + 1, correctStreak: 0, lastWrongAt: iso(Date.now()), resolved: false });
    else if (m && !m.resolved) state.mistakes.set(id, { ...m, correctStreak: m.correctStreak + 1, resolved: m.correctStreak + 1 >= 2 });
    return state.mistakes.get(id);
  }
  // Đề bài không kèm đáp án.
  const publicQuestion = ({ id, orderIndex, type, prompt, points, options }) => ({ id, orderIndex, type, prompt, points, options });
  const exerciseRead = (user, lesson, ex) => {
    const subs = state.submissions.filter((s) => s.userId === user.id && s.exerciseId === ex.id);
    const best = subs.reduce((m, s) => (!m || s.score > m.score ? s : m), null);
    return {
      id: ex.id, title: ex.title, instruction: ex.instruction, difficulty: ex.difficulty,
      passScore: ex.passScore, orderIndex: ex.orderIndex,
      questions: ex.questions.map(publicQuestion),
      bestSubmission: best ? { attemptNo: best.attemptNo, score: best.score, maxScore: best.maxScore, createdAt: best.createdAt } : null,
      exercises: lesson.exercises.map((e) => {
        const bs = state.submissions.filter((s) => s.userId === user.id && s.exerciseId === e.id);
        const bestScore = bs.length ? Math.max(...bs.map((s) => s.score)) : null;
        return {
          id: e.id, title: e.title, orderIndex: e.orderIndex, difficulty: e.difficulty,
          questionCount: e.questions.length, passScore: e.passScore, bestScore,
          passed: bestScore !== null && bestScore >= e.passScore,
        };
      }),
    };
  };

  // ── Định tuyến ───────────────────────────────────────────────────────────
  const routes = [];
  const route = (method, pattern, handler, { auth = true } = {}) => {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:([a-zA-Z]+)/g, (_m, k) => (keys.push(k), '([^/]+)')) + '/?$');
    routes.push({ method, re, keys, handler, auth });
  };
  const body = (ctx) => {
    if (ctx.body === null || typeof ctx.body !== 'object') throw bad('Nội dung gửi lên không hợp lệ.');
    return ctx.body;
  };

  // Hệ thống
  route('GET', '/api/v1/health', () => ({ status: 'ok', mock: true }), { auth: false });
  route('GET', '/api/v1/health/ready', () => ({ status: 'ok', mock: true }), { auth: false });
  route('GET', '/api/v1/meta', () => ({ apiVersion: 'v1', contractsHash: CONTRACTS_HASH, minMobileVersion: MIN_MOBILE_VERSION }), { auth: false });

  // Xác thực
  route('POST', '/api/v1/auth/register', (ctx) => {
    const { email, password, displayName } = body(ctx);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email ?? '')) throw bad('Email không hợp lệ.');
    if (typeof password !== 'string' || password.length < 8) throw bad('Mật khẩu cần ít nhất 8 ký tự.');
    if (typeof displayName !== 'string' || displayName.trim().length < 2) throw bad('Tên hiển thị cần từ 2 ký tự.');
    const lower = email.toLowerCase();
    if ([...state.users.values()].some((u) => u.email === lower)) throw new HttpError(409, 'CONFLICT', 'Email này đã được đăng ký.');
    const user = { id: randomUUID(), email: lower, displayName: displayName.trim(), role: 'LEARNER', locale: 'vi', emailVerifiedAt: null, createdAt: iso(Date.now()), password };
    state.users.set(user.id, user);
    state.credits.set(user.id, { balance: 0, transactions: [] });
    moveCredits(user, 'ADJUST', 10000, 'WELCOME'); // máy chủ thật tặng lúc xác minh email
    // Như máy chủ thật: chưa cấp phiên, phải nhập mã OTP. Mã giả luôn là MOCK_OTP.
    return [201, { user: publicUser(user), verificationRequired: true }];
  }, { auth: false });
  route('POST', '/api/v1/auth/login', (ctx) => {
    const { email, password } = body(ctx);
    const user = [...state.users.values()].find((u) => u.email === String(email ?? '').toLowerCase());
    if (!user || user.password !== password) throw unauth('Email hoặc mật khẩu không đúng.');
    if (!user.emailVerifiedAt) throw new HttpError(403, 'EMAIL_NOT_VERIFIED', `Email chưa được xác minh. Mã giả: ${MOCK_OTP}.`);
    return issueSession(user);
  }, { auth: false });
  route('POST', '/api/v1/auth/verify-email', (ctx) => {
    const { email, code } = body(ctx);
    const user = [...state.users.values()].find((u) => u.email === String(email ?? '').toLowerCase());
    if (!user || user.emailVerifiedAt || code !== MOCK_OTP) throw bad('Mã không đúng hoặc đã hết hạn.');
    user.emailVerifiedAt = iso(Date.now());
    return issueSession(user);
  }, { auth: false });
  route('POST', '/api/v1/auth/verify-email/send', () => ({ ok: true }), { auth: false });
  route('POST', '/api/v1/auth/refresh', (ctx) => {
    const { refreshToken } = body(ctx);
    const rec = state.refreshTokens.get(refreshToken);
    if (!rec) throw unauth('Phiên đăng nhập không còn hợp lệ.');
    if (rec.used) {
      // Dùng lại token đã xoay vòng = nghi bị đánh cắp → thu hồi cả họ token (như máy chủ thật).
      for (const [t, r] of state.refreshTokens) if (r.userId === rec.userId) state.refreshTokens.delete(t);
      throw unauth('Phiên đăng nhập không còn hợp lệ.');
    }
    rec.used = true;
    return issueSession(state.users.get(rec.userId));
  }, { auth: false });
  const endSession = (all) => (ctx) => {
    const token = ctx.body?.refreshToken;
    const rec = state.refreshTokens.get(token);
    if (rec && all) {
      for (const [k, r] of state.refreshTokens) if (r.userId === rec.userId) state.refreshTokens.delete(k);
    } else if (rec) {
      state.refreshTokens.delete(token);
    }
    return [204];
  };
  route('POST', '/api/v1/auth/logout', endSession(false), { auth: false });
  route('POST', '/api/v1/auth/logout-all', endSession(true), { auth: false });
  route('POST', '/api/v1/auth/forgot-password', (ctx) => {
    const user = [...state.users.values()].find((u) => u.email === String(body(ctx).email ?? '').toLowerCase());
    if (user) {
      const token = `mock-reset-${randomUUID()}`;
      state.resetTokens.set(token, user.id);
      log(`[mock] Đặt lại mật khẩu cho ${user.email}: learn://reset-password?token=${token}`);
    }
    return [202, { message: 'Nếu email có tài khoản, một thư đặt lại mật khẩu đã được gửi.' }];
  }, { auth: false });
  route('POST', '/api/v1/auth/reset-password', (ctx) => {
    const { token, newPassword } = body(ctx);
    const userId = state.resetTokens.get(token);
    if (!userId) throw new HttpError(400, 'VALIDATION_FAILED', 'Đường dẫn đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.');
    if (typeof newPassword !== 'string' || newPassword.length < 8) throw bad('Mật khẩu cần ít nhất 8 ký tự.');
    state.users.get(userId).password = newPassword;
    state.resetTokens.delete(token);
    return [204];
  }, { auth: false });

  route('POST', '/api/v1/auth/reset-password-code', (ctx) => {
    const { email, code, newPassword } = body(ctx);
    const user = [...state.users.values()].find((u) => u.email === String(email ?? '').toLowerCase());
    if (!user || code !== MOCK_OTP) throw bad('Mã không đúng hoặc đã hết hạn.');
    if (typeof newPassword !== 'string' || newPassword.length < 8) throw bad('Mật khẩu cần ít nhất 8 ký tự.');
    user.password = newPassword;
    return [204];
  }, { auth: false });

  // Khóa học
  route('GET', '/api/v1/workspace', (ctx) => ({
    courses: state.courses.filter((c) => isMember(ctx.user, c) || (c.userId === ctx.user.id && !c.ownerHiddenAt)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((c) => courseSummary(ctx.user, c)),
  }));
  route('POST', '/api/v1/courses', (ctx) => {
    const { title, description, language } = body(ctx);
    if (typeof title !== 'string' || !title.trim()) throw bad('Vui lòng nhập tên khóa học.');
    if (title.length > 200) throw bad('Tên khóa học tối đa 200 ký tự.');
    checkQuota(ctx.user, 'COURSES_CREATED');
    const c = addCourse(state, ctx.user.id, title.trim(), description ?? null, Date.now());
    c.status = 'DRAFT';
    c.language = language === 'en' ? 'en' : 'vi';
    return [201, courseDetail(ctx.user, c)];
  });
  route('GET', '/api/v1/courses/:id', (ctx) => courseDetail(ctx.user, readCourse(ctx.user, ctx.params.id)));
  route('PATCH', '/api/v1/courses/:id', (ctx) => {
    const c = ownCourse(ctx.user, ctx.params.id);
    Object.assign(c, parse(patchCourseSchema, ctx), { updatedAt: iso(Date.now()) });
    return courseDetail(ctx.user, c);
  });
  // Điểm cao nhất thay cho độ thành thạo. Khoá không có chương (sinh kiểu cũ) là một chương.
  route('GET', '/api/v1/courses/:id/path', (ctx) => {
    const c = readCourse(ctx.user, ctx.params.id);
    const all = courseLessons(c.id);
    const units = state.units.filter((u) => u.courseId === c.id);
    if (!units.length && !all.length) return { courseId: c.id, units: [] };
    const shown = units.length ? units : [{ id: c.id, title: c.title, orderIndex: 0, status: 'READY', guidebookMd: null }];
    return { courseId: c.id, units: shown.map((u) => pathUnit(ctx.user, u, units.length ? all.filter((l) => l.unitId === u.id) : all)) };
  });
  function pathUnit(user, u, own) {
    const lessons = own.map((l) => {
      const { bestScore } = getProgress(state, user.id, l.id);
      return { ...lessonSummary(user, l), strength: bestScore === null ? null : bestScore / 100 };
    });
    const completedCount = lessons.filter((l) => l.progressStatus === 'COMPLETED').length;
    const job = state.jobs.find((j) => j.unitId === u.id && (j.status === 'QUEUED' || j.status === 'RUNNING'));
    return {
      id: u.id, title: u.title, orderIndex: u.orderIndex, guidebookMd: u.guidebookMd, lessons, completedCount,
      status: job && u.status !== 'READY' ? 'GENERATING' : u.status,
      lessonCount: lessons.length,
      mastered: lessons.length > 0 && lessons.every((l) => (l.strength ?? 0) >= 0.8),
      generation: job ? { progress: job.progress, queued: job.status === 'QUEUED', stuck: false, error: null, missing: u.generation?.missing ?? 0, retrying: u.status === 'READY' } : (u.generation ?? null),
    };
  }
  const ownUnit = (user, id) => {
    const u = state.units.find((x) => x.id === id);
    if (!u) throw notFound('Không tìm thấy chương.');
    ownCourse(user, u.courseId);
    return u;
  };
  route('POST', '/api/v1/ai/units/:id/generate', (ctx) => {
    const u = ownUnit(ctx.user, ctx.params.id);
    const running = state.jobs.find((j) => j.unitId === u.id && (j.status === 'QUEUED' || j.status === 'RUNNING'));
    if (running) return [202, jobSummary(running)];
    // Tạo nốt bài hỏng thì không mất credit, như server thật.
    const missing = u.status === 'READY' ? (u.generation?.missing ?? 0) : 0;
    if (u.status === 'READY' && !missing) throw new HttpError(409, 'CONFLICT', 'Chương này đã có bài.');
    if (!missing) moveCredits(ctx.user, 'SPEND', -CREDIT_COSTS.UNIT, 'UNIT');
    const job = addJob(state, ownCourse(ctx.user, u.courseId), ctx.user, Date.now(), 'QUEUED', 'GENERATE_UNIT');
    job.unitId = u.id;
    return [202, jobSummary(job)];
  });

  // Tài liệu
  route('GET', '/api/v1/courses/:id/documents', (ctx) => {
    const c = ownCourse(ctx.user, ctx.params.id);
    return { documents: state.documents.filter((d) => d.courseId === c.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(documentList) };
  });
  route('POST', '/api/v1/courses/:id/documents/text', (ctx) => {
    const c = ownCourse(ctx.user, ctx.params.id);
    const parsed = importTextDocumentSchema.safeParse(body(ctx));
    if (!parsed.success) throw bad('Văn bản nhập không hợp lệ.');
    const input = parsed.data;
    if (!input.pages.some((page) => page.text.trim())) throw bad('Tài liệu chưa có văn bản.');
    checkQuota(ctx.user, 'DOCUMENTS_UPLOADED');
    const doc = addDocument(state, c, input.filename, input.sourceMimeType, input.sourceSizeBytes, Date.now());
    doc.status = 'EXTRACTED';
    doc.pageCount = input.pages.filter((page) => page.page !== null).length || null;
    doc.chunks = input.pages.filter((page) => page.text.trim()).map((page) => ({
      id: randomUUID(), documentId: doc.id, filename: doc.filename,
      pageFrom: page.page, pageTo: page.page, headingPath: null,
      excerpt: page.text.slice(0, 1000), truncated: page.text.length > 1000,
    }));
    doc.chunkCount = doc.chunks.length;
    return [201, documentList(doc)];
  });
  route('POST', '/api/v1/courses/:id/documents/upload-url', (ctx) => {
    const c = ownCourse(ctx.user, ctx.params.id);
    const { filename, mimeType, sizeBytes } = body(ctx);
    if (!/\.(pdf|txt|md|docx|pptx)$/i.test(filename ?? '')) throw new HttpError(422, 'UNSUPPORTED_FILE_TYPE', 'Chỉ nhận PDF, TXT, Markdown, DOCX, PPTX.');
    if (!(sizeBytes > 0) || sizeBytes > 26_214_400) throw new HttpError(413, 'PAYLOAD_TOO_LARGE', 'Tệp tối đa 25 MB.');
    checkQuota(ctx.user, 'DOCUMENTS_UPLOADED');
    const doc = addDocument(state, c, filename, mimeType, sizeBytes, Date.now());
    // Presigned URL giả trỏ về chính server này, theo Host của request → điện thoại trong LAN tới được.
    return [201, { documentId: doc.id, uploadUrl: `${ctx.origin}/mock-storage/${doc.id}`, expiresInSec: 900 }];
  });
  route('POST', '/api/v1/documents/:id/confirm', (ctx) => {
    const doc = state.documents.find((d) => d.id === ctx.params.id && d.userId === ctx.user.id);
    if (!doc) throw notFound('Không tìm thấy tài liệu.');
    if (doc.status !== 'PENDING') return [200, documentList(doc)];
    doc.status = 'UPLOADED';
    doc.confirmedAtMs = Date.now();
    return [200, documentList(doc)];
  });

  // AI
  route('POST', '/api/v1/ai/courses/:id/generate-lessons', (ctx) => {
    const c = ownCourse(ctx.user, ctx.params.id);
    const input = ctx.body ?? {};
    if (!state.documents.some((d) => d.courseId === c.id && d.status === 'EXTRACTED')) {
      throw new HttpError(409, 'CONFLICT', 'Khóa học chưa có tài liệu nào đã trích xuất xong.');
    }
    const running = state.jobs.find((j) => j.courseId === c.id && (j.status === 'QUEUED' || j.status === 'RUNNING'));
    if (running) return [202, jobSummary(running)];
    moveCredits(ctx.user, 'SPEND', -CREDIT_COSTS.COURSE, 'COURSE');
    const job = addJob(state, c, ctx.user, Date.now());
    job.difficulty = ['EASY', 'MEDIUM', 'HARD'].includes(input.difficulty) ? input.difficulty : 'MEDIUM';
    job.inputParams = { difficulty: job.difficulty, language: input.language ?? c.language };
    return [202, jobSummary(job)];
  });
  const ownJob = (ctx) => {
    const j = state.jobs.find((x) => x.id === ctx.params.jobId && x.userId === ctx.user.id);
    if (!j) throw notFound('Không tìm thấy tác vụ AI.');
    return j;
  };
  route('GET', '/api/v1/ai/jobs', (ctx) => {
    const courseId = ctx.query.get('courseId');
    return {
      jobs: state.jobs
        .filter((j) => j.userId === ctx.user.id && (!courseId || j.courseId === courseId))
        .sort((a, b) => b.queuedAt.localeCompare(a.queuedAt))
        .map(jobSummary),
    };
  });
  route('GET', '/api/v1/ai/jobs/:jobId', (ctx) => jobSummary(ownJob(ctx)));
  route('POST', '/api/v1/ai/jobs/:jobId/cancel', (ctx) => {
    const j = ownJob(ctx);
    if (j.status === 'QUEUED' || j.status === 'RUNNING') {
      if (j.status === 'QUEUED') moveCredits(ctx.user, 'REFUND', CREDIT_COSTS[j.type === 'GENERATE_FLASHCARDS' ? 'FLASHCARDS' : 'COURSE'], null);
      j.status = 'CANCELLED';
      j.finishedAt = iso(Date.now());
      j.progressLabel = 'Đã hủy';
    }
    return jobSummary(j);
  });

  // Bài học
  route('GET', '/api/v1/courses/:id/lessons', (ctx) => {
    const c = readCourse(ctx.user, ctx.params.id);
    return { lessons: courseLessons(c.id).map((l) => lessonSummary(ctx.user, l)) };
  });
  route('PATCH', '/api/v1/courses/:id/lessons/reorder', (ctx) => {
    const c = ownCourse(ctx.user, ctx.params.id);
    const ids = body(ctx).lessonIds;
    const mine = courseLessons(c.id);
    if (!Array.isArray(ids) || ids.length !== mine.length || !mine.every((l) => ids.includes(l.id))) throw bad('Danh sách bài học không khớp khóa học.');
    ids.forEach((id, i) => { state.lessons.find((l) => l.id === id).orderIndex = i; });
    return { lessons: courseLessons(c.id).map((l) => lessonSummary(ctx.user, l)) };
  });
  // Đáp án của cả khoá, để app chấm khi mất mạng.
  route('GET', '/api/v1/courses/:id/answer-keys', (ctx) => {
    const c = ownCourse(ctx.user, ctx.params.id);
    const questions = courseLessons(c.id).flatMap((l) => l.exercises).flatMap((e) => e.questions);
    return { keys: questions.map((q) => ({ questionId: q.id, correctAnswer: q.key, explanation: q.explanation ?? null, source: null })) };
  });
  route('GET', '/api/v1/courses/:id/lessons/:lessonId', (ctx) => lessonRead(ctx.user, ownLesson(ctx.user, ctx.params.lessonId, ctx.params.id)));
  route('PATCH', '/api/v1/courses/:id/lessons/:lessonId', (ctx) => {
    const l = ownLesson(ctx.user, ctx.params.lessonId, ctx.params.id);
    const p = body(ctx);
    if (p.title !== undefined) { if (String(p.title).length < 5 || String(p.title).length > 200) throw bad('Tiêu đề cần từ 5 đến 200 ký tự.'); l.title = p.title; }
    if (p.summary !== undefined) l.summary = p.summary;
    if (p.contentMd !== undefined) { if (String(p.contentMd).length < 10 || String(p.contentMd).length > 12000) throw bad('Nội dung cần từ 10 đến 12000 ký tự.'); l.contentMd = p.contentMd; }
    if (p.status !== undefined) l.status = p.status;
    l.editedByUserAt = iso(Date.now());
    return lessonRead(ctx.user, l);
  });
  route('DELETE', '/api/v1/courses/:id/lessons/:lessonId', (ctx) => {
    const l = ownLesson(ctx.user, ctx.params.lessonId, ctx.params.id);
    state.lessons = state.lessons.filter((x) => x.id !== l.id);
    courseLessons(l.courseId).forEach((x, i) => { x.orderIndex = i; });
    return [204];
  });
  route('GET', '/api/v1/courses/:id/lessons/:lessonId/sources', (ctx) => {
    const l = ownLesson(ctx.user, ctx.params.lessonId, ctx.params.id);
    const chunks = state.documents.flatMap((d) => d.chunks);
    return { sources: l.chunkIds.map((id) => chunks.find((c) => c.id === id)).filter(Boolean).map((c) => ({ chunkId: c.id, documentId: c.documentId, filename: c.filename, pageFrom: c.pageFrom, pageTo: c.pageTo, headingPath: c.headingPath, excerpt: c.excerpt, truncated: c.truncated })) };
  });
  route('POST', '/api/v1/courses/:id/lessons/:lessonId/start', (ctx) => {
    const l = ownLesson(ctx.user, ctx.params.lessonId, ctx.params.id);
    const p = getProgress(state, ctx.user.id, l.id);
    if (p.status === 'NOT_STARTED') setProgress(state, ctx.user.id, l.id, 'IN_PROGRESS', p.bestScore);
    return [204];
  });

  // Bài tập
  route('GET', '/api/v1/lessons/:lessonId/exercise', (ctx) => {
    const l = ownLesson(ctx.user, ctx.params.lessonId);
    if (!l.exercises.length) throw notFound('Bài học này chưa có bài tập.');
    const wanted = ctx.query.get('exerciseId');
    const ex = wanted ? l.exercises.find((e) => e.id === wanted) : [...l.exercises].sort((a, b) => a.orderIndex - b.orderIndex)[0];
    if (!ex) throw notFound('Không tìm thấy bài tập.');
    return exerciseRead(ctx.user, l, ex);
  });
  // Chấm một câu, không lưu gì (contracts 1.8.0).
  route('POST', '/api/v1/lessons/:lessonId/exercise/check', (ctx) => {
    const l = ownLesson(ctx.user, ctx.params.lessonId);
    const { exerciseId, answer } = body(ctx);
    const ex = l.exercises.find((e) => e.id === exerciseId);
    if (!ex) throw notFound('Không tìm thấy bài tập.');
    const q = ex.questions.find((x) => x.id === answer?.questionId);
    if (!q) throw notFound('Không tìm thấy câu hỏi.');
    return { questionId: q.id, isCorrect: gradeQuestion(q, answer), correctAnswer: q.key, explanation: q.explanation ?? null };
  });
  route('POST', '/api/v1/lessons/:lessonId/exercise/submit', (ctx) => {
    const l = ownLesson(ctx.user, ctx.params.lessonId);
    const { answers, exerciseId } = body(ctx);
    if (!Array.isArray(answers) || !answers.length) throw bad('Chưa có câu trả lời nào.');
    const ex = exerciseId ? l.exercises.find((e) => e.id === exerciseId) : l.exercises[0];
    if (!ex) throw notFound('Không tìm thấy bài tập.');
    const byQ = new Map(answers.map((a) => [a.questionId, a]));
    const results = ex.questions.map((q) => {
      const ok = gradeQuestion(q, byQ.get(q.id));
      recordAnswer(ctx.user, q.id, ok);
      return { questionId: q.id, isCorrect: ok, correctAnswer: q.key, explanation: q.explanation, pointsEarned: ok ? q.points : 0 };
    });
    // Như máy chủ thật: điểm luôn theo thang 100.
    const maxScore = 100;
    const score = Math.round((results.reduce((s, r) => s + r.pointsEarned, 0) / ex.questions.reduce((s, q) => s + q.points, 0)) * maxScore);
    const passed = score >= ex.passScore;
    const attemptNo = state.submissions.filter((s) => s.userId === ctx.user.id && s.exerciseId === ex.id).length + 1;
    const sub = { id: randomUUID(), userId: ctx.user.id, courseId: l.courseId, lessonId: l.id, exerciseId: ex.id, attemptNo, score, maxScore, passed, createdAt: iso(Date.now()) };
    state.submissions.push(sub);
    const prev = getProgress(state, ctx.user.id, l.id);
    const best = Math.max(prev.bestScore ?? 0, score);
    const done = prev.status === 'COMPLETED' || passed;
    setProgress(state, ctx.user.id, l.id, done ? 'COMPLETED' : 'IN_PROGRESS', best);
    return [201, { id: sub.id, exerciseId: ex.id, lessonCompleted: done, attemptNo, score, maxScore, passed, createdAt: sub.createdAt, results }];
  });

  // Tiến trình
  // XP như server (spec 2026-11-20): lần nộp đầu mỗi bài tập mỗi ngày 10 (+5 nếu đạt), trần 100/ngày.
  // Mock không cộng XP ôn thẻ.
  const DAILY_XP_CAP = 100;
  function xpSummary(user) {
    const byDay = new Map();
    const seen = new Set();
    for (const s of [...mySubs(user)].reverse()) {
      const day = s.createdAt.slice(0, 10);
      if (seen.has(day + s.exerciseId)) continue;
      seen.add(day + s.exerciseId);
      byDay.set(day, Math.min(DAILY_XP_CAP, (byDay.get(day) ?? 0) + (s.passed ? 15 : 10)));
    }
    const today = iso(Date.now()).slice(0, 10);
    const week = weekStart(today);
    let xpThisWeek = 0;
    let xpTotal = 0;
    for (const [day, xp] of byDay) {
      xpTotal += xp;
      if (day >= week) xpThisWeek += xp;
    }
    return { xpToday: byDay.get(today) ?? 0, xpThisWeek, xpTotal, dailyXpCap: DAILY_XP_CAP };
  }
  const weekStart = (day) => {
    const d = new Date(day + 'T00:00:00Z');
    return iso(d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY).slice(0, 10);
  };
  const minutesOn = (user, day) =>
    mySubs(user).filter((s) => s.createdAt.startsWith(day)).length * 3 +
    Math.ceil((state.readings ?? []).filter((r) => r.userId === user.id && r.readAt.startsWith(day)).reduce((n, r) => n + r.durationMs, 0) / 60_000);
  const mySubs = (user) => state.submissions.filter((s) => s.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  route('GET', '/api/v1/progress/overview', (ctx) => {
    const courses = state.courses.filter((c) => c.userId === ctx.user.id);
    const all = courses.flatMap((c) => courseLessons(c.id));
    const scores = all.map((l) => getProgress(state, ctx.user.id, l.id).bestScore).filter((s) => s !== null);
    const days = new Set(mySubs(ctx.user).map((s) => s.createdAt.slice(0, 10)));
    // Chuỗi ngày liên tiếp có làm bài, tính tới hôm nay (hoặc hôm qua nếu hôm nay chưa làm).
    const dayKey = (ms) => iso(ms).slice(0, 10);
    let cursor = days.has(dayKey(Date.now())) ? Date.now() : Date.now() - DAY;
    let streak = 0;
    while (days.has(dayKey(cursor))) {
      streak++;
      cursor -= DAY;
    }
    return {
      courseCount: courses.length,
      completedLessons: all.filter((l) => getProgress(state, ctx.user.id, l.id).status === 'COMPLETED').length,
      totalLessons: all.length,
      averageScore: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null,
      activeStreak: streak,
      lastStudyDay: [...days].sort().at(-1) ?? null,
      minutesToday: minutesOn(ctx.user, dayKey(Date.now())),
      ...xpSummary(ctx.user),
    };
  });
  route('GET', '/api/v1/progress/calendar', (ctx) => ({
    today: iso(Date.now()).slice(0, 10),
    studied: [...new Set(mySubs(ctx.user).map((s) => s.createdAt.slice(0, 10)))],
    frozen: [],
  }));
  route('GET', '/api/v1/progress/courses', (ctx) => ({
    courses: state.courses.filter((c) => c.userId === ctx.user.id).map((c) => {
      const { lessons, done } = courseCounts(ctx.user, c);
      return { courseId: c.id, courseTitle: c.title, completed: done, total: lessons.length, percent: lessons.length ? Math.round((done / lessons.length) * 100) : 0 };
    }),
  }));
  route('GET', '/api/v1/progress/history', (ctx) => {
    const limit = Math.min(100, Math.max(1, Number(ctx.query.get('limit')) || 20));
    const offset = Number(ctx.query.get('cursor')) || 0;
    const all = mySubs(ctx.user);
    const items = all.slice(offset, offset + limit).map((s) => {
      const course = state.courses.find((c) => c.id === s.courseId);
      const lesson = state.lessons.find((l) => l.id === s.lessonId);
      const ex = lesson?.exercises.find((e) => e.id === s.exerciseId);
      return { id: s.id, courseId: s.courseId, lessonId: s.lessonId, exerciseId: s.exerciseId, passed: s.passed, lessonTitle: lesson?.title ?? '(bài đã xoá)', courseTitle: course?.title ?? '(khóa đã xoá)', exerciseTitle: ex?.title ?? null, score: s.score, maxScore: s.maxScore, createdAt: s.createdAt };
    });
    return { items, nextCursor: offset + limit < all.length ? String(offset + limit) : null };
  });

  // Credit. MOCK_BILLING=live: đơn có mã QR và thông tin chuyển khoản (giả); gọi demo-pay để "tiền về".
  const BILLING = process.env.MOCK_BILLING === 'live' ? 'live' : 'demo';
  const transferFor = (code, amount) => (BILLING === 'demo' ? null : {
    bankName: 'MBBank', accountNumber: '0000123456789', accountName: 'LEARN THU NGHIEM', content: code,
    qrUrl: `https://qr.sepay.vn/img?acc=0000123456789&bank=MBBank&amount=${amount}&des=${code}`,
  });
  route('GET', '/api/v1/credits', (ctx) => ({ balance: state.credits.get(ctx.user.id).balance, costs: CREDIT_COSTS, packages: CREDIT_PACKAGES, topUpEnabled: true, mode: BILLING }));
  route('GET', '/api/v1/credits/transactions', (ctx) => ({ items: state.credits.get(ctx.user.id).transactions, nextCursor: null }));
  route('GET', '/api/v1/credits/orders', (ctx) => ({ orders: state.creditOrders.filter((o) => o.userId === ctx.user.id) }));
  route('POST', '/api/v1/credits/orders', (ctx) => {
    const pack = CREDIT_PACKAGES.find((p) => p.code === body(ctx).packageCode);
    if (!pack) throw notFound('Không có gói credit này.');
    const order = { id: randomUUID(), userId: ctx.user.id, code: 'LEARNTESTTEST', packageCode: pack.code, credits: pack.credits, amountVnd: pack.amountVnd, status: 'PENDING', expiresAt: iso(Date.now() + DAY), paidAt: null, createdAt: iso(Date.now()), mode: BILLING, transfer: transferFor('LEARNTESTTEST', pack.amountVnd) };
    state.creditOrders.unshift(order);
    return [201, order];
  });
  const ownOrder = (ctx) => {
    const o = state.creditOrders.find((x) => x.id === ctx.params.id && x.userId === ctx.user.id);
    if (!o) throw notFound('Không tìm thấy đơn nạp.');
    return o;
  };
  const settle = (o) => {
    if (o.status === 'PENDING') {
      o.status = 'PAID';
      o.paidAt = iso(Date.now());
      o.transfer = null;
      moveCredits(state.users.get(o.userId), 'TOPUP', o.credits, o.code);
    }
    return o;
  };
  route('GET', '/api/v1/credits/orders/:id', ownOrder);
  route('POST', '/api/v1/credits/orders/:id/demo-pay', (ctx) => {
    return settle(ownOrder(ctx));
  });

  // Quản trị
  route('GET', '/api/v1/admin/metrics', (ctx) => {
    requireAdmin(ctx.user);
    const today = iso(Date.now()).slice(0, 10);
    const days = Array.from({ length: 7 }, (_, i) => iso(Date.now() - (6 - i) * DAY).slice(0, 10));
    return {
      generatedAt: iso(Date.now()),
      totals: {
        users: state.users.size,
        usersToday: [...state.users.values()].filter((u) => u.createdAt.startsWith(today)).length,
        courses: state.courses.length, documents: state.documents.length, aiJobs: state.jobs.length,
        aiJobsToday: state.jobs.filter((j) => j.queuedAt.startsWith(today)).length,
        submissions: state.submissions.length, totalCostUsd: Number((state.jobs.length * 0.0312).toFixed(4)),
        revenueVnd: state.creditOrders.filter((o) => o.status === 'PAID').reduce((sum, o) => sum + o.amountVnd, 0),
        creditsOutstanding: [...state.credits.values()].reduce((sum, c) => sum + c.balance, 0),
      },
      dailyCosts: days.map((date, i) => ({ date, totalCostUsd: Number((0.02 + i * 0.011).toFixed(4)), jobCount: 1 + (i % 3), totalInputTokens: 2400 * (1 + (i % 3)), totalOutputTokens: 1300 * (1 + (i % 3)) })),
    };
  });
  route('GET', '/api/v1/admin/ai-jobs', (ctx) => {
    requireAdmin(ctx.user);
    const status = ctx.query.get('status');
    return { jobs: state.jobs.filter((j) => !status || j.status === status).sort((a, b) => b.queuedAt.localeCompare(a.queuedAt)).map(adminJob) };
  });
  const q = (ctx) => (ctx.query.get('q') ?? '').toLowerCase();
  route('GET', '/api/v1/admin/users', (ctx) => {
    requireAdmin(ctx.user);
    return {
      users: [...state.users.values()].filter((u) => u.email.includes(q(ctx))).map((u) => ({
        ...publicUser(u),
        courseCount: state.courses.filter((c) => c.userId === u.id).length,
        creditBalance: state.credits.get(u.id)?.balance ?? 0,
        createdAt: u.createdAt,
      })),
    };
  });
  route('GET', '/api/v1/admin/courses', (ctx) => {
    requireAdmin(ctx.user);
    return {
      courses: state.courses.filter((c) => c.title.toLowerCase().includes(q(ctx)))
        .map((c) => ({ ...courseSummary(state.users.get(c.userId), c), ownerEmail: state.users.get(c.userId)?.email ?? '' })),
    };
  });
  const adminOrder = (o) => ({ ...o, email: state.users.get(o.userId)?.email ?? '', paidVia: o.paidAt ? 'demo' : null });
  route('GET', '/api/v1/admin/credit-orders', (ctx) => {
    requireAdmin(ctx.user);
    return { orders: state.creditOrders.map(adminOrder) };
  });
  route('POST', '/api/v1/admin/credit-orders/:id/settle', (ctx) => {
    requireAdmin(ctx.user);
    const o = state.creditOrders.find((x) => x.id === ctx.params.id);
    if (!o) throw notFound('Không tìm thấy đơn nạp.');
    if (o.status !== 'PENDING') throw new HttpError(409, 'CONFLICT', 'Đơn này đã được thanh toán.');
    settle(o);
    return { ok: true };
  });
  const reports = [
    { id: randomUUID(), targetType: 'COURSE', targetId: randomUUID(), targetLabel: 'Khoá học có nội dung quảng cáo rất dài dòng', reason: 'SPAM', detail: 'Bài nào cũng chèn link bán hàng.', status: 'OPEN', reporterName: 'Học viên Demo', createdAt: iso(Date.now() - 2 * 3600_000) },
    { id: randomUUID(), targetType: 'CARD', targetId: randomUUID(), targetLabel: 'HTML là gì?', reason: 'OTHER', detail: null, status: 'OPEN', reporterName: 'Học viên Demo', createdAt: iso(Date.now() - DAY) },
    { id: randomUUID(), targetType: 'USER', targetId: randomUUID(), targetLabel: null, reason: 'HARASSMENT', detail: null, status: 'REMOVED', reporterName: 'Học viên Demo', createdAt: iso(Date.now() - 3 * DAY) },
  ];
  route('POST', '/api/v1/reports', (ctx) => {
    const { targetType, targetId, reason, detail = null } = parse(createReportSchema, ctx);
    const lesson = targetType === 'LESSON' ? ownLesson(ctx.user, targetId) : null;
    reports.unshift({ id: randomUUID(), targetType, targetId, targetLabel: lesson?.title ?? null, reason, detail, status: 'OPEN', reporterName: ctx.user.displayName, createdAt: iso(Date.now()) });
    return { ok: true };
  });
  route('GET', '/api/v1/admin/reports', (ctx) => { requireAdmin(ctx.user); return { reports }; });
  route('POST', '/api/v1/admin/reports/:id/resolve', (ctx) => {
    requireAdmin(ctx.user);
    const r = reports.find((x) => x.id === ctx.params.id);
    if (!r) throw notFound('Không tìm thấy báo cáo.');
    r.status = body(ctx).action === 'REMOVE' ? 'REMOVED' : 'DISMISSED';
    return r;
  });
  const anyJob = (ctx) => {
    requireAdmin(ctx.user);
    const j = state.jobs.find((x) => x.id === ctx.params.jobId);
    if (!j) throw notFound('Không tìm thấy tác vụ AI.');
    return j;
  };
  route('GET', '/api/v1/admin/ai-jobs/:jobId', (ctx) => {
    const j = anyJob(ctx);
    return { ...adminJob(j), attempt: j.attempt, inputParams: j.inputParams, runs: j.runs };
  });
  route('GET', '/api/v1/admin/ai-jobs/:jobId/audit-log', (ctx) => ({ entries: state.audit.filter((a) => a.entityId === anyJob(ctx).id) }));
  route('POST', '/api/v1/admin/ai-jobs/:jobId/retry', (ctx) => {
    const j = anyJob(ctx);
    if (j.status !== 'FAILED' && j.status !== 'CANCELLED') throw new HttpError(409, 'CONFLICT', 'Chỉ chạy lại được tác vụ đã lỗi hoặc đã hủy.');
    Object.assign(j, { status: 'QUEUED', progress: 0, progressLabel: null, error: null, queuedAt: iso(Date.now()), queuedAtMs: Date.now(), startedAt: null, finishedAt: null, attempt: j.attempt + 1, materialized: false });
    state.audit.push({ id: randomUUID(), actorEmail: ctx.user.email, action: 'ai_job.retry', entityType: 'AIJob', entityId: j.id, metadata: { attempt: j.attempt }, createdAt: iso(Date.now()) });
    return adminJob(j);
  });

  // Disposable review schedules for exercising the review UI offline.
  function reviewCards(user) {
    return state.lessons.flatMap((lesson) => {
      const course = state.courses.find((c) => c.id === lesson.courseId && c.userId === user.id);
      if (!course) return [];
      return lesson.exercises.flatMap((exercise) => exercise.questions.map((question) => {
        const saved = reviewState.get(`${user.id}:${question.id}`);
        const answerText = question.type === 'MULTIPLE_CHOICE'
          ? question.options.find((option) => option.id === question.key.optionId)?.content ?? ''
          : question.type === 'TRUE_FALSE' ? (question.key.value ? 'Đúng' : 'Sai')
          : question.key.acceptable.join(', ');
        return {
          questionId: question.id, prompt: question.prompt, type: question.type,
          answerText, explanation: question.explanation ?? null,
          courseId: course.id, courseTitle: course.title, lessonId: lesson.id, lessonTitle: lesson.title,
          // Mỗi khoá đến hạn bài đầu tiên, các bài sau vào ngày mai: hàng ôn không bị câu hỏi chiếm hết.
          dueAt: saved?.dueAt ?? iso(Date.now() + (lesson.orderIndex === 0 ? -DAY : DAY)),
          intervalDays: saved?.intervalDays ?? 0, repetitions: saved?.repetitions ?? 0,
        };
      }));
    });
  }
  route('GET', '/api/v1/reviews/due', (ctx) => {
    const cards = reviewCards(ctx.user);
    const due = cards.filter((card) => Date.parse(card.dueAt) <= Date.now());
    const next = cards.filter((card) => Date.parse(card.dueAt) > Date.now()).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
    const limit = Math.max(1, Math.min(50, Number(ctx.query.get('limit')) || 20));
    return { cards: due.slice(0, limit), dueCount: due.length, nextDueAt: next[0]?.dueAt ?? null };
  });
  route('POST', '/api/v1/reviews/:questionId', (ctx) => {
    const parsed = submitReviewSchema.safeParse(body(ctx));
    if (!parsed.success) throw bad('Đánh giá không hợp lệ.');
    const card = reviewCards(ctx.user).find((item) => item.questionId === ctx.params.questionId);
    if (!card) throw notFound('Không tìm thấy thẻ ôn tập.');
    const intervalDays = { AGAIN: 0, HARD: 1, GOOD: 3, EASY: 7 }[parsed.data.grade];
    recordAnswer(ctx.user, card.questionId, parsed.data.grade !== 'AGAIN');
    const result = {
      questionId: card.questionId, dueAt: iso(Date.now() + intervalDays * DAY),
      intervalDays, repetitions: intervalDays ? card.repetitions + 1 : 0,
      easeFactor: 2.5, applied: true,
    };
    reviewState.set(`${ctx.user.id}:${card.questionId}`, result);
    return result;
  });

  // Kho lỗi sai: câu của khoá đang có, sai nhiều rồi sai gần đây trước.
  const mistakesOf = (user) => state.courses.filter((c) => c.userId === user.id).flatMap((course) =>
    courseLessons(course.id).flatMap((lesson) => lesson.exercises.flatMap((exercise) =>
      exercise.questions.flatMap((question) => {
        const m = state.mistakes.get(`${user.id}:${question.id}`);
        return m ? [{ m, question, exercise, lesson, course }] : [];
      }))));
  route('GET', '/api/v1/reviews/mistakes', (ctx) => {
    const courseId = ctx.query.get('courseId');
    return {
      items: mistakesOf(ctx.user)
        .filter((x) => !x.m.resolved && (!courseId || x.course.id === courseId))
        .sort((a, b) => b.m.wrongCount - a.m.wrongCount || b.m.lastWrongAt.localeCompare(a.m.lastWrongAt))
        .map(({ m, question, exercise, lesson, course }) => ({
          question: publicQuestion(question), exerciseId: exercise.id,
          lessonId: lesson.id, lessonTitle: lesson.title, courseId: course.id, courseTitle: course.title,
          wrongCount: m.wrongCount, correctStreak: m.correctStreak, lastWrongAt: m.lastWrongAt,
        })),
    };
  });
  route('POST', '/api/v1/reviews/mistakes/:questionId', (ctx) => {
    const parsed = practiceMistakeSchema.safeParse(body(ctx));
    if (!parsed.success || parsed.data.answer.questionId !== ctx.params.questionId) throw bad('Câu trả lời không hợp lệ.');
    const q = mistakesOf(ctx.user).find((x) => x.question.id === ctx.params.questionId)?.question;
    if (!q) throw notFound('Không có câu này trong kho lỗi sai.');
    const isCorrect = gradeQuestion(q, parsed.data.answer);
    const { resolved, correctStreak } = recordAnswer(ctx.user, q.id, isCorrect);
    return { questionId: q.id, isCorrect, correctAnswer: q.key, explanation: q.explanation ?? null, resolved, correctStreak };
  });

  // Bộ thẻ tự tạo (W1) và Thẻ nháp AI (W2). Lưu trong `state` để /__mock/reset xoá luôn.
  const decksOf = (user) => {
    const all = (state.decks ??= []);
    if (!all.some((d) => d.userId === user.id) && !state.seededDecks?.has(user.id)) {
      (state.seededDecks ??= new Set()).add(user.id);
      const now = iso(Date.now());
      const deck = { id: randomUUID(), userId: user.id, title: 'Từ vựng mẫu', courseId: null, createdAt: now, updatedAt: now };
      all.push(deck);
      [['hello', 'xin chào'], ['thank you', 'cảm ơn'], ['goodbye', 'tạm biệt']].forEach(([front, back]) => newCard(deck, front, back));
    }
    return all.filter((d) => d.userId === user.id);
  };
  function newCard(deck, front, back, id = randomUUID(), sourceQuote = null) {
    const now = iso(Date.now());
    const card = { id, deckId: deck.id, front, back, sourceQuote, dueAt: now, intervalDays: 0, repetitions: 0, lastReviewedAt: null, createdAt: now, updatedAt: now };
    (state.cards ??= []).push(card);
    return card;
  }
  const cardsOf = (deckId) => (state.cards ?? []).filter((c) => c.deckId === deckId);
  const isDue = (c) => Date.parse(c.dueAt) <= Date.now();
  const deckSummary = (d) => {
    const cards = cardsOf(d.id);
    return {
      id: d.id, title: d.title, courseId: d.courseId, cardCount: cards.length,
      newCount: cards.filter((c) => c.repetitions === 0 && !c.lastReviewedAt).length,
      learningCount: cards.filter((c) => c.lastReviewedAt).length,
      dueCount: cards.filter(isDue).length, createdAt: d.createdAt, updatedAt: d.updatedAt,
    };
  };
  const ownDeck = (ctx, id = ctx.params.id) => {
    const d = decksOf(ctx.user).find((x) => x.id === id);
    if (!d) throw notFound('Không tìm thấy bộ thẻ.');
    return d;
  };
  const ownCard = (ctx) => {
    const c = (state.cards ?? []).find((x) => x.id === ctx.params.id);
    if (!c || !decksOf(ctx.user).some((d) => d.id === c.deckId)) throw notFound('Không tìm thấy thẻ.');
    return c;
  };
  const parse = (schema, ctx) => {
    const r = schema.safeParse(body(ctx));
    if (!r.success) throw bad(r.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ.');
    return r.data;
  };
  const dueResponse = (cards, ctx) => {
    const limit = Math.max(1, Math.min(50, Number(ctx.query.get('limit')) || 20));
    const due = cards.filter(isDue).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
    const next = cards.filter((c) => !isDue(c)).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
    const pick = ({ id, deckId, front, back, dueAt, intervalDays, repetitions }) => ({ id, deckId, front, back, dueAt, intervalDays, repetitions });
    return { cards: due.slice(0, limit).map(pick), dueCount: due.length, nextDueAt: next[0]?.dueAt ?? null };
  };
  const myCards = (user) => decksOf(user).flatMap((d) => cardsOf(d.id));

  route('GET', '/api/v1/decks', (ctx) => ({ decks: decksOf(ctx.user).map(deckSummary) }));
  route('POST', '/api/v1/decks', (ctx) => {
    const input = parse(createDeckSchema, ctx);
    if (input.courseId) ownCourse(ctx.user, input.courseId);
    const existing = input.id && decksOf(ctx.user).find((d) => d.id === input.id);
    if (existing) return [201, deckSummary(existing)];
    const now = iso(Date.now());
    const deck = { id: input.id ?? randomUUID(), userId: ctx.user.id, title: input.title, courseId: input.courseId ?? null, createdAt: now, updatedAt: now };
    state.decks.push(deck);
    return [201, deckSummary(deck)];
  });
  route('PATCH', '/api/v1/decks/:id', (ctx) => {
    const deck = ownDeck(ctx);
    const input = parse(patchDeckSchema, ctx);
    if (input.courseId) ownCourse(ctx.user, input.courseId);
    Object.assign(deck, input, { updatedAt: iso(Date.now()) });
    return deckSummary(deck);
  });
  route('DELETE', '/api/v1/decks/:id', (ctx) => {
    const deck = ownDeck(ctx);
    state.decks = state.decks.filter((d) => d !== deck);
    state.cards = (state.cards ?? []).filter((c) => c.deckId !== deck.id);
    return [204];
  });
  route('GET', '/api/v1/decks/:id/cards', (ctx) => {
    const deck = ownDeck(ctx);
    return { deck: deckSummary(deck), cards: cardsOf(deck.id) };
  });
  route('POST', '/api/v1/decks/:id/cards', (ctx) => {
    const deck = ownDeck(ctx);
    const input = parse(createFlashcardSchema, ctx);
    const existing = input.id && cardsOf(deck.id).find((c) => c.id === input.id);
    if (existing) return [201, existing];
    deck.updatedAt = iso(Date.now());
    return [201, newCard(deck, input.front, input.back, input.id)];
  });
  route('GET', '/api/v1/decks/:id/due', (ctx) => dueResponse(cardsOf(ownDeck(ctx).id), ctx));
  route('GET', '/api/v1/flashcards/due', (ctx) => dueResponse(myCards(ctx.user), ctx));
  route('PATCH', '/api/v1/cards/:id', (ctx) => {
    const card = ownCard(ctx);
    const input = parse(patchFlashcardSchema, ctx);
    if (input.deckId) ownDeck(ctx, input.deckId);
    Object.assign(card, input, { updatedAt: iso(Date.now()) });
    return card;
  });
  route('DELETE', '/api/v1/cards/:id', (ctx) => {
    const card = ownCard(ctx);
    state.cards = state.cards.filter((c) => c !== card);
    return [204];
  });
  route('POST', '/api/v1/cards/:id/review', (ctx) => {
    const card = ownCard(ctx);
    const { grade } = parse(submitFlashcardReviewSchema, ctx);
    const intervalDays = { AGAIN: 0, HARD: 1, GOOD: 3, EASY: 7 }[grade];
    const now = Date.now();
    // AGAIN: đến hạn lại sau 1 phút để phiên ôn không lặp ngay thẻ vừa chấm.
    Object.assign(card, { dueAt: iso(now + (intervalDays ? intervalDays * DAY : 60_000)), intervalDays, repetitions: intervalDays ? card.repetitions + 1 : 0, lastReviewedAt: iso(now), updatedAt: iso(now) });
    return { cardId: card.id, dueAt: card.dueAt, intervalDays, repetitions: card.repetitions, easeFactor: 2.5, applied: true };
  });

  // Hàng đợi "Ôn tập": câu hỏi bài tập + thẻ tự tạo, trộn theo dueAt, cắt REVIEW_QUEUE_LIMIT.
  route('GET', '/api/v1/reviews/queue', (ctx) => {
    const titles = new Map(decksOf(ctx.user).map((d) => [d.id, d.title]));
    const all = [
      ...reviewCards(ctx.user).map((c) => ({ kind: 'question', ...c })),
      ...myCards(ctx.user).map((c) => ({ kind: 'flashcard', id: c.id, deckId: c.deckId, deckTitle: titles.get(c.deckId), front: c.front, back: c.back, dueAt: c.dueAt })),
    ];
    const due = all.filter(isDue).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
    const next = all.filter((c) => !isDue(c)).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
    return { items: due.slice(0, REVIEW_QUEUE_LIMIT), dueCount: due.length, nextDueAt: next[0]?.dueAt ?? null };
  });

  route('POST', '/api/v1/ai/courses/:id/generate-flashcards', (ctx) => {
    const c = readCourse(ctx.user, ctx.params.id);
    const input = parse(generateFlashcardsSchema, ctx);
    moveCredits(ctx.user, 'SPEND', -CREDIT_COSTS.FLASHCARDS, 'FLASHCARDS');
    const job = addJob(state, c, ctx.user, Date.now(), 'QUEUED', 'GENERATE_FLASHCARDS');
    job.inputParams = input;
    return [202, jobSummary(job)];
  });
  route('POST', '/api/v1/ai/generate-flashcards', (ctx) => {
    const input = parse(generateFlashcardsFromTextSchema, ctx);
    moveCredits(ctx.user, 'SPEND', -CREDIT_COSTS.FLASHCARDS, 'FLASHCARDS');
    const job = addJob(state, { id: null, language: 'vi' }, ctx.user, Date.now(), 'QUEUED', 'GENERATE_FLASHCARDS');
    job.inputParams = { count: input.count, title: input.sources.map((s) => s.name).join(', ') };
    return [202, jobSummary(job)];
  });
  const myDrafts = (user) => (state.flashcardDrafts ?? []).filter((d) => d.userId === user.id);
  const ownDraft = (ctx) => {
    const d = myDrafts(ctx.user).find((x) => x.id === ctx.params.id);
    if (!d) throw notFound('Không tìm thấy thẻ nháp.');
    return d;
  };
  const publicDraft = ({ userId: _u, ...d }) => d;
  route('GET', '/api/v1/flashcards/drafts', (ctx) => {
    const jobId = ctx.query.get('aiJobId');
    return { drafts: myDrafts(ctx.user).filter((d) => !jobId || d.aiJobId === jobId).map(publicDraft) };
  });
  route('POST', '/api/v1/flashcards/drafts/accept', (ctx) => {
    const input = parse(acceptFlashcardDraftsSchema, ctx);
    const drafts = myDrafts(ctx.user).filter((d) => input.draftIds.includes(d.id));
    if (!drafts.length) throw notFound('Không tìm thấy thẻ nháp.');
    let deck;
    if (input.deckId) deck = ownDeck(ctx, input.deckId);
    else {
      decksOf(ctx.user);
      const now = iso(Date.now());
      deck = { id: randomUUID(), userId: ctx.user.id, title: input.newDeckTitle, courseId: drafts[0].courseId, createdAt: now, updatedAt: now };
      state.decks.push(deck);
    }
    drafts.forEach((d) => newCard(deck, d.front, d.back, undefined, d.sourceQuote));
    state.flashcardDrafts = state.flashcardDrafts.filter((d) => !drafts.includes(d));
    return { deckId: deck.id, accepted: drafts.length };
  });
  route('PATCH', '/api/v1/flashcards/drafts/:id', (ctx) => {
    const d = ownDraft(ctx);
    Object.assign(d, parse(patchFlashcardDraftSchema, ctx));
    return publicDraft(d);
  });
  route('DELETE', '/api/v1/flashcards/drafts/:id', (ctx) => {
    const d = ownDraft(ctx);
    state.flashcardDrafts = state.flashcardDrafts.filter((x) => x !== d);
    return [204];
  });

  route('POST', '/api/v1/feedback', (ctx) => {
    const input = parse(submitFeedbackSchema, ctx);
    (state.feedback ??= []).push({ ...input, userId: ctx.user.id, createdAt: iso(Date.now()) });
    return [201, { saved: input.answers.length }];
  });

  // Thuật ngữ, thống kê, mục đã lưu, trò chơi: đủ dữ liệu để mở màn; luật thật nằm ở server.
  const conceptsOf = (c) => {
    if (!courseLessons(c.id).length) return [];
    return [
      ['API', 'Giao diện để hai chương trình nói chuyện với nhau.', ['giao diện lập trình']],
      ['Kiểu dữ liệu', 'Quy định giá trị nào được phép và làm được gì với nó.', []],
      ['Từ khóa', 'Từ có ý nghĩa riêng trong ngôn ngữ, không dùng làm tên biến.', []],
    ].map(([term, definition, aliases], i) => ({ id: `${c.id}-k${i}`, term, definition, aliases, unitId: c.id, unitTitle: c.title }));
  };
  route('GET', '/api/v1/courses/:id/concepts', (ctx) => ({ concepts: conceptsOf(readCourse(ctx.user, ctx.params.id)) }));
  route('POST', '/api/v1/courses/:id/concepts/deck', (ctx) => {
    const c = readCourse(ctx.user, ctx.params.id);
    const title = `Thuật ngữ · ${c.title}`;
    let deck = decksOf(ctx.user).find((d) => d.title === title);
    if (!deck) {
      const now = iso(Date.now());
      deck = { id: randomUUID(), userId: ctx.user.id, title, courseId: c.id, createdAt: now, updatedAt: now };
      state.decks.push(deck);
    }
    const have = new Set(cardsOf(deck.id).map((x) => x.front));
    const missing = conceptsOf(c).filter((k) => !have.has(k.term));
    missing.forEach((k) => newCard(deck, k.term, k.definition));
    return { deckId: deck.id, added: missing.length };
  });
  route('POST', '/api/v1/documents/article', () => { throw bad('API mock không đọc được link.'); });
  route('GET', '/api/v1/progress/stats', (ctx) => {
    const subs = mySubs(ctx.user);
    const days = Array.from({ length: 14 }, (_, i) => iso(Date.now() - (13 - i) * DAY).slice(0, 10)).map((day) => ({ day, minutes: minutesOn(ctx.user, day) }));
    const courses = state.courses.filter((c) => c.userId === ctx.user.id);
    return {
      days: days.slice(7),
      previousMinutes: days.slice(0, 7).reduce((n, d) => n + d.minutes, 0),
      masteredLessons: courses.flatMap((c) => courseLessons(c.id)).filter((l) => (getProgress(state, ctx.user.id, l.id).bestScore ?? 0) >= 80).length,
      units: courses.map((c) => {
        const mine = subs.filter((s) => s.courseId === c.id);
        return { unitId: c.id, unitTitle: c.title, courseId: c.id, courseTitle: c.title, correct: mine.reduce((n, s) => n + s.score, 0), total: mine.reduce((n, s) => n + s.maxScore, 0), practiceLessonId: mine[0]?.lessonId };
      }).filter((u) => u.total > 0),
      weakConcepts: courses.filter((c) => subs.some((s) => s.courseId === c.id)).slice(0, 1).flatMap((c) => conceptsOf(c).slice(0, 2).map((k, i) => ({ term: k.term, definition: k.definition, courseId: c.id, courseTitle: c.title, wrongCount: 4 - i }))),
    };
  });
  route('POST', '/api/v1/progress/readings', (ctx) => {
    const r = parse(recordReadingSchema, ctx);
    state.readings ??= [];
    if (!state.readings.some((x) => x.id === r.id)) state.readings.push({ ...r, userId: ctx.user.id });
    return { id: r.id };
  });
  const bookmarksOf = (user) => (state.bookmarks ??= []).filter((b) => b.userId === user.id);
  const publicBookmark = ({ userId: _u, ...b }) => b;
  route('GET', '/api/v1/bookmarks', (ctx) => ({ bookmarks: bookmarksOf(ctx.user).map(publicBookmark) }));
  route('POST', '/api/v1/bookmarks', (ctx) => {
    const { lessonId, questionId = null, note } = parse(saveBookmarkSchema, ctx);
    const l = ownLesson(ctx.user, lessonId);
    const q = questionId && l.exercises.flatMap((e) => e.questions).find((x) => x.id === questionId);
    if (questionId && !q) throw notFound('Không tìm thấy nội dung cần lưu.');
    let b = bookmarksOf(ctx.user).find((x) => x.lessonId === lessonId && x.questionId === questionId);
    if (!b) {
      const c = readCourse(ctx.user, l.courseId);
      b = { id: randomUUID(), userId: ctx.user.id, lessonId, lessonTitle: l.title, courseId: c.id, courseTitle: c.title, questionId, prompt: q ? q.prompt : null, note: null, createdAt: iso(Date.now()) };
      state.bookmarks.unshift(b);
    }
    if (note !== undefined) b.note = note || null;
    return publicBookmark(b);
  });
  route('DELETE', '/api/v1/bookmarks/:id', (ctx) => {
    state.bookmarks = (state.bookmarks ?? []).filter((b) => b.id !== ctx.params.id || b.userId !== ctx.user.id);
    return { id: ctx.params.id };
  });
  const gameOf = (user) => {
    const today = iso(Date.now()).slice(0, 10);
    const subs = mySubs(user).filter((s) => s.createdAt.startsWith(today));
    const claimed = (state.claimed ??= new Set());
    const quest = (code, title, target, progress) => ({ code, title, target, progress: Math.min(target, progress), xp: 5, claimed: claimed.has(`${user.id}:${today}:${code}`) });
    return {
      hearts: 5, maxHearts: 5, nextHeartAt: null, boostUntil: null,
      quests: [
        quest('GOAL', `Học đủ ${prefsOf(user).dailyGoalMinutes} phút`, prefsOf(user).dailyGoalMinutes, minutesOn(user, today)),
        quest('PASS_1', 'Đạt 1 bài luyện tập', 1, subs.filter((s) => s.passed).length),
        quest('REVIEW_10', 'Ôn 10 thẻ', 10, myCards(user).filter((k) => k.lastReviewedAt?.startsWith(today)).length),
      ],
      questsThisMonth: [...claimed].filter((k) => k.startsWith(`${user.id}:${today.slice(0, 7)}`)).length,
    };
  };
  route('GET', '/api/v1/game', (ctx) => gameOf(ctx.user));
  route('POST', '/api/v1/game/quests/:code/claim', (ctx) => {
    const q = gameOf(ctx.user).quests.find((x) => x.code === ctx.params.code);
    if (!q) throw notFound('Không có nhiệm vụ này hôm nay.');
    if (q.progress < q.target) throw new HttpError(409, 'CONFLICT', 'Nhiệm vụ chưa hoàn thành.');
    state.claimed.add(`${ctx.user.id}:${iso(Date.now()).slice(0, 10)}:${q.code}`);
    return gameOf(ctx.user);
  });

  const prefsOf = (user) => {
    const withLessons = state.courses.find((c) => c.userId === user.id && courseLessons(c.id).length > 0);
    return { dailyGoalMinutes: 10, reminderHour: 19, activeCourseId: withLessons?.id ?? null, ...prefs.get(user.id) };
  };
  route('GET', '/api/v1/auth/me/prefs', (ctx) => prefsOf(ctx.user));
  route('PATCH', '/api/v1/auth/me/prefs', (ctx) => {
    prefs.set(ctx.user.id, { ...prefs.get(ctx.user.id), ...parse(updateUserPrefsSchema, ctx) });
    return prefsOf(ctx.user);
  });

  route('PATCH', '/api/v1/auth/me', (ctx) => {
    Object.assign(ctx.user, parse(patchMeSchema, ctx));
    return [200, { user: publicUser(ctx.user) }];
  });

  route('DELETE', '/api/v1/auth/me', (ctx) => {
    if (ctx.user.password !== body(ctx).password) throw unauth('Mật khẩu không đúng.');
    for (const [token, rec] of state.refreshTokens) if (rec.userId === ctx.user.id) state.refreshTokens.delete(token);
    state.users.delete(ctx.user.id);
    state.courses = state.courses.filter((c) => c.userId !== ctx.user.id);
    return [204];
  });

  route('POST', '/api/v1/auth/change-password', (ctx) => {
    const input = parse(changePasswordSchema, ctx);
    if (ctx.user.password !== input.currentPassword) throw unauth('Mật khẩu hiện tại không đúng.');
    ctx.user.password = input.newPassword;
    // Giống máy chủ thật: thu hồi mọi phiên cũ, cấp phiên mới cho máy đang dùng.
    for (const [token, rec] of state.refreshTokens) if (rec.userId === ctx.user.id) state.refreshTokens.delete(token);
    return issueSession(ctx.user);
  });

  // Bạn học (spec 2026-11-20). Dữ liệu mẫu theo người dùng; mã `KETBAN22` mời được.
  const friendBook = new Map();
  const DEMO_CODE = 'KETBAN22';
  const EMAIL_INVITE_MESSAGE = 'Nếu email này có tài khoản, lời mời kết bạn đã được gửi.';
  function book(user) {
    if (!friendBook.has(user.id)) {
      const ago = (d) => iso(Date.now() - d * DAY);
      friendBook.set(user.id, {
        myCode: 'K7M2Q9XA',
        hidden: false,
        friends: [
          { userId: randomUUID(), displayName: 'Lan Anh', xp: 85, since: ago(20), hidden: false },
          { userId: randomUUID(), displayName: 'Minh Quân', xp: 40, since: ago(6), hidden: false },
          { userId: randomUUID(), displayName: 'Thảo', xp: 0, since: ago(3), hidden: true },
        ],
        incoming: [{ id: randomUUID(), userId: randomUUID(), displayName: 'Hoàng Nam', createdAt: ago(1) }],
        outgoing: [],
      });
    }
    return friendBook.get(user.id);
  }
  const findRequest = (b, id) => {
    const inc = b.incoming.find((r) => r.id === id);
    const out = b.outgoing.find((r) => r.id === id);
    if (!inc && !out) throw notFound('Không tìm thấy lời mời.');
    return { inc, out };
  };
  route('GET', '/api/v1/friends', (ctx) => {
    const b = book(ctx.user);
    return {
      myCode: b.myCode,
      leaderboardHidden: b.hidden,
      friends: b.friends.map((f) => ({ userId: f.userId, displayName: f.displayName, xpThisWeek: f.hidden ? null : f.xp, since: f.since })),
      incoming: b.incoming,
      outgoing: b.outgoing,
    };
  });
  // Chia sẻ khoá học
  const linkOf = (id) => {
    const l = shareLinks.get(id);
    return { link: l ? { url: `https://learn.example/share/${l.token}`, createdAt: l.createdAt } : null };
  };
  route('GET', '/api/v1/courses/:id/members', (ctx) => {
    ownCourse(ctx.user, ctx.params.id);
    return { members: membersOf(ctx.params.id) };
  });
  route('POST', '/api/v1/courses/:id/members', (ctx) => {
    ownCourse(ctx.user, ctx.params.id);
    const { userIds } = body(ctx);
    const list = membersOf(ctx.params.id);
    for (const f of book(ctx.user).friends) {
      if (userIds.includes(f.userId) && !list.some((m) => m.userId === f.userId)) {
        list.push({ userId: f.userId, displayName: f.displayName, source: 'FRIEND', addedAt: iso(Date.now()) });
      }
    }
    courseMembers.set(ctx.params.id, list);
    return { members: list };
  });
  route('DELETE', '/api/v1/courses/:id/members/:userId', (ctx) => {
    ownCourse(ctx.user, ctx.params.id);
    courseMembers.set(ctx.params.id, membersOf(ctx.params.id).filter((m) => m.userId !== ctx.params.userId));
    return [204];
  });
  route('GET', '/api/v1/courses/:id/share-link', (ctx) => {
    ownCourse(ctx.user, ctx.params.id);
    return linkOf(ctx.params.id);
  });
  route('POST', '/api/v1/courses/:id/share-link', (ctx) => {
    ownCourse(ctx.user, ctx.params.id);
    // Như máy chủ thật: base64url của đúng 16 byte, nên ký tự cuối chỉ có 2 bit nghĩa. Sai khuôn thì
    // mã đi qua Bluetooth sẽ bị đổi và máy nhận báo link đã tắt.
    shareLinks.set(ctx.params.id, { token: `${randomUUID().replace(/-/g, '').slice(0, 21)}A`, createdAt: iso(Date.now()) });
    return [201, linkOf(ctx.params.id)];
  });
  route('DELETE', '/api/v1/courses/:id/share-link', (ctx) => {
    ownCourse(ctx.user, ctx.params.id);
    shareLinks.delete(ctx.params.id);
    return [204];
  });
  route('POST', '/api/v1/courses/:id/hide', (ctx) => {
    ownCourse(ctx.user, ctx.params.id).ownerHiddenAt = iso(Date.now());
    shareLinks.delete(ctx.params.id);
    return [204];
  });
  route('POST', '/api/v1/courses/:id/unhide', (ctx) => {
    ownCourse(ctx.user, ctx.params.id).ownerHiddenAt = null;
    return [204];
  });
  const sharedCourse = (token) => {
    const [id] = [...shareLinks.entries()].find(([, l]) => l.token === token) ?? [];
    const c = state.courses.find((x) => x.id === id);
    if (!c) throw notFound('Link chia sẻ không còn hiệu lực.');
    return c;
  };
  route('GET', '/api/v1/share/:token', (ctx) => {
    const c = sharedCourse(ctx.params.token);
    return {
      courseId: c.id, title: c.title, ownerName: state.users.get(c.userId)?.displayName ?? '',
      lessonCount: courseLessons(c.id).length,
    };
  });
  route('POST', '/api/v1/share/:token/join', (ctx) => {
    const c = sharedCourse(ctx.params.token);
    if (c.userId === ctx.user.id) {
      c.ownerHiddenAt = null;
      return { courseId: c.id, access: 'OWNER' };
    }
    if (blockedBetween(ctx.user.id, c.userId)) throw notFound('Link chia sẻ không còn hiệu lực.');
    if (!isMember(ctx.user, c))
      courseMembers.set(c.id, [
        ...membersOf(c.id),
        { userId: ctx.user.id, displayName: ctx.user.displayName, source: 'LINK', addedAt: iso(Date.now()) },
      ]);
    return { courseId: c.id, access: 'VIEWER' };
  });
  route('DELETE', '/api/v1/courses/:id/membership', (ctx) => {
    const c = readCourse(ctx.user, ctx.params.id);
    courseMembers.set(c.id, membersOf(c.id).filter((m) => m.userId !== ctx.user.id));
    return [204];
  });
  route('GET', '/api/v1/blocks', (ctx) => ({
    blocked: [...blocks]
      .filter(([k]) => k.startsWith(`${ctx.user.id}:`))
      .map(([k, blockedAt]) => {
        const userId = k.slice(ctx.user.id.length + 1);
        return { userId, displayName: state.users.get(userId)?.displayName ?? '', blockedAt };
      }),
  }));
  route('POST', '/api/v1/blocks/:userId', (ctx) => {
    const other = state.users.get(ctx.params.userId);
    if (!other || other.id === ctx.user.id) throw notFound('Không tìm thấy người dùng.');
    blocks.set(`${ctx.user.id}:${other.id}`, iso(Date.now()));
    for (const c of state.courses) {
      const out = c.userId === ctx.user.id ? other.id : c.userId === other.id ? ctx.user.id : null;
      if (out) courseMembers.set(c.id, membersOf(c.id).filter((m) => m.userId !== out));
    }
    return {};
  });
  route('DELETE', '/api/v1/blocks/:userId', (ctx) => {
    blocks.delete(`${ctx.user.id}:${ctx.params.userId}`);
    return {};
  });
  route('GET', '/api/v1/notifications', () => ({ notifications: [], unread: 0 }));
  route('POST', '/api/v1/notifications/read', () => ({}));
  route('POST', '/api/v1/push-tokens', () => ({}));

  route('GET', '/api/v1/friends/leaderboard', (ctx) => {
    const b = book(ctx.user);
    const rows = [
      { userId: ctx.user.id, displayName: ctx.user.displayName, xp: xpSummary(ctx.user).xpThisWeek, me: true },
      ...b.friends.filter((f) => !f.hidden).map((f) => ({ userId: f.userId, displayName: f.displayName, xp: f.xp, me: false })),
    ].sort((x, y) => y.xp - x.xp || x.displayName.localeCompare(y.displayName, 'vi'));
    return { weekStart: weekStart(iso(Date.now()).slice(0, 10)), entries: rows.map((r, i) => ({ rank: i + 1, ...r })) };
  });
  route('POST', '/api/v1/friends/code/rotate', (ctx) => {
    const b = book(ctx.user);
    b.myCode = randomUUID().replace(/[^A-HJ-NP-Z2-9]/gi, '').toUpperCase().slice(0, 8).padEnd(8, 'X');
    return [201, { myCode: b.myCode }];
  });
  route('POST', '/api/v1/friends/invite', (ctx) => {
    const input = body(ctx);
    const b = book(ctx.user);
    if (typeof input.email === 'string') return [201, { message: EMAIL_INVITE_MESSAGE }];
    const code = String(input.code ?? '').trim().toUpperCase();
    if (!/^[A-HJ-NP-Z2-9]{8}$/.test(code)) throw bad('Mã mời gồm 8 ký tự chữ và số.');
    if (code === b.myCode) throw new HttpError(400, 'BAD_REQUEST', 'Đây là mã mời của chính bạn.');
    if (code !== DEMO_CODE) throw notFound('Không tìm thấy mã mời này.');
    if (b.outgoing.some((r) => r.displayName === 'Bạn Demo')) return [201, { message: 'Bạn đã gửi lời mời này rồi.' }];
    b.outgoing.unshift({ id: randomUUID(), userId: randomUUID(), displayName: 'Bạn Demo', createdAt: iso(Date.now()) });
    return [201, { message: 'Đã gửi lời mời kết bạn.' }];
  });
  route('POST', '/api/v1/friends/requests/:id/accept', (ctx) => {
    const b = book(ctx.user);
    const { inc } = findRequest(b, ctx.params.id);
    if (!inc) throw notFound('Không tìm thấy lời mời.');
    b.incoming = b.incoming.filter((r) => r !== inc);
    b.friends.push({ userId: inc.userId, displayName: inc.displayName, xp: 0, since: iso(Date.now()), hidden: false });
    return [201, { ok: true }];
  });
  route('DELETE', '/api/v1/friends/requests/:id', (ctx) => {
    const b = book(ctx.user);
    findRequest(b, ctx.params.id);
    b.incoming = b.incoming.filter((r) => r.id !== ctx.params.id);
    b.outgoing = b.outgoing.filter((r) => r.id !== ctx.params.id);
    return { ok: true };
  });
  route('PATCH', '/api/v1/friends/settings', (ctx) => {
    const input = body(ctx);
    if (typeof input.leaderboardHidden !== 'boolean') throw bad('Thiếu leaderboardHidden.');
    book(ctx.user).hidden = input.leaderboardHidden;
    return { leaderboardHidden: input.leaderboardHidden };
  });
  route('DELETE', '/api/v1/friends/:userId', (ctx) => {
    const b = book(ctx.user);
    if (!b.friends.some((f) => f.userId === ctx.params.userId)) throw notFound('Không tìm thấy bạn học.');
    b.friends = b.friends.filter((f) => f.userId !== ctx.params.userId);
    return { ok: true };
  });

  // Công cụ của mock
  route('POST', '/__mock/reset', () => { state = createState(options); reviewState.clear(); friendBook.clear(); prefs.clear(); shareLinks.clear(); courseMembers.clear(); blocks.clear(); return [200, { reset: true }]; }, { auth: false });

  function request(path, { method = 'GET', body = null, headers = {} } = {}) {
    const requestId = randomUUID();
    const url = new URL(path, 'http://mock.local');
    try {
      tick(state);
      const found = routes.find((r) => r.method === method && r.re.test(url.pathname));
      if (!found) throw notFound('Không có endpoint ' + method + ' ' + url.pathname + '.');
      const params = {};
      const m = url.pathname.match(found.re);
      found.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      const ctx = { params, query: url.searchParams, body, origin: url.origin, user: found.auth ? authenticate({ headers }) : null };
      const out = found.handler(ctx);
      const [status, payload] = Array.isArray(out) && typeof out[0] === 'number' ? out : [200, out];
      return { status, payload };
    } catch (err) {
      const e = err instanceof HttpError ? err : new HttpError(500, 'INTERNAL_ERROR', 'Lỗi nội bộ của API mock.');
      if (!(err instanceof HttpError)) log(String(err.stack));
      return { status: e.status, payload: { type: 'about:blank', title: TITLES[e.status] ?? 'Error', status: e.status, code: e.code, detail: e.message, requestId, ...(e.meta ? { meta: e.meta } : {}) } };
    }
  }
  return { request, getState: () => state };
}
module.exports = { createMockApi };
