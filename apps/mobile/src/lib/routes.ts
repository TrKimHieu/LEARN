import type { Href } from 'expo-router';
import type { ReportTargetType } from '@/contracts';

/**
 * Đường dẫn trong app — một chỗ duy nhất. Params chỉ mang ID (bài giảng §4.4: màn đích tự đọc
 * dữ liệu mới nhất từ query cache/API, không truyền cả object qua route).
 */
export const routes = {
  login: '/login' as Href,
  review: '/review' as Href,
  mistakes: '/mistakes' as Href,
  settings: '/settings' as Href,
  newCourse: '/course/new' as Href,
  /** Thêm tài liệu vào khoá có sẵn: dùng lại màn tạo khoá, bỏ bước đặt tên. */
  addDocument: (courseId: string): Href => ({ pathname: '/course/new', params: { courseId } }),
  course: (courseId: string): Href => ({ pathname: '/course/[courseId]', params: { courseId } }),
  lesson: (courseId: string, lessonId: string): Href => ({
    pathname: '/course/[courseId]/lesson/[lessonId]',
    params: { courseId, lessonId },
  }),
  practice: (courseId: string, lessonId: string, exerciseId?: string): Href => ({
    pathname: '/course/[courseId]/lesson/[lessonId]/practice',
    params: exerciseId ? { courseId, lessonId, exercise: exerciseId } : { courseId, lessonId },
  }),
  editLesson: (courseId: string, lessonId: string): Href => ({
    pathname: '/course/[courseId]/lesson/[lessonId]/edit',
    params: { courseId, lessonId },
  }),
  /** Bảng thuật ngữ của khoá. */
  concepts: (courseId: string): Href => `/course/${courseId}/concepts` as Href,
  saved: '/saved' as Href,
  welcome: '/welcome' as Href,
  credits: '/credits' as Href,
  creditOrder: (orderId: string): Href => `/credits/${orderId}` as Href,
  storage: '/storage' as Href,
  language: '/language' as Href,
  changePassword: '/settings-password' as Href,
  deleteAccount: '/delete-account' as Href,
  me: '/me' as Href,
  account: '/account' as Href,
  blocked: '/blocked' as Href,
  history: '/history' as Href,
  deck: (deckId: string): Href => ({ pathname: '/deck/[deckId]', params: { deckId } }),
  deckReview: (deckId?: string): Href => ({
    pathname: '/deck-review',
    params: deckId ? { deck: deckId } : {},
  }),
  generateCards: '/flashcards-generate' as Href,
  generateCardsFrom: (courseId: string, kind: 'lesson' | 'document', sourceId: string): Href => ({
    pathname: '/flashcards-generate',
    params: { courseId, kind, sourceId },
  }),
  /** `title`: tên gợi ý cho bộ thẻ mới. */
  drafts: (jobId?: string, title?: string): Href => ({
    pathname: '/flashcards-drafts',
    params: { ...(jobId && { job: jobId }), ...(title && { title }) },
  }),
  report: (type: ReportTargetType, id: string, label?: string): Href => ({
    pathname: '/report',
    params: label ? { type, id, label } : { type, id },
  }),
  /** Báo lỗi một câu hỏi: gửi dưới dạng báo cáo bài học, kèm đề của câu. Cắt đề cho URL khỏi dài. */
  reportQuestion: (lessonId: string, prompt: string): Href => ({
    pathname: '/report',
    params: { type: 'LESSON', id: lessonId, question: prompt.slice(0, 200) },
  }),
  /** Tài liệu gốc ở đúng chỗ trích `[n]` của bài học. */
  sourceViewer: (courseId: string, lessonId: string, chunkId: string): Href => ({
    pathname: '/source-viewer',
    params: { courseId, lessonId, chunkId },
  }),
  adminReports: '/admin/reports' as Href,
  admin: '/admin' as Href,
  adminAiJobs: '/admin/ai-jobs' as Href,
  adminDirectory: '/admin/directory' as Href,
  adminAiJob: (jobId: string): Href => ({ pathname: '/admin/ai-jobs/[jobId]', params: { jobId } }),
};
