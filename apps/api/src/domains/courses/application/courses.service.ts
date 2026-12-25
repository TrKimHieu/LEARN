import { Injectable } from '@nestjs/common';
import type {
  CourseStatus,
  CreateCourseInput,
  PatchCourseInput,
  CourseSummary,
  CourseDetail,
} from '@learn/contracts';
import { ApiError } from '../../../core/exceptions/errors';
import { UsageService } from '../../credits/application/usage.service';
import { CourseRepository } from '../infrastructure/repositories/course.repository';

/** Cột của Course mà cả `toSummary` lẫn `toDetail` cần — tránh truyền 7 tham số rời. */
interface CourseRow {
  id: string;
  title: string;
  description: string | null;
  language: string;
  status: string;
  code: string | null;
  coverImage: string | null;
  createdAt: Date;
  updatedAt: Date;
  ownerId: string;
  ownerHiddenAt: Date | null;
}

@Injectable()
export class CoursesService {
  constructor(
    private readonly usage: UsageService,
    private readonly courses: CourseRepository,
  ) {}

  /**
   * Danh sách khoá học của một người.
   *
   * Trước đây mỗi khoá học gọi `toSummary()`, và mỗi `toSummary()` bắn 3 câu COUNT riêng
   * (lesson, document, progress) — tức `1 + 3N` truy vấn cho N khoá học. 20 khoá học = 61
   * round-trip cho một màn danh sách. `Promise.all` chỉ làm chúng chạy song song, không
   * làm chúng ít đi, và còn mở 3N kết nối cùng lúc trong pool.
   *
   * Nay: 1 câu lấy khoá học + 3 câu `groupBy` gộp cho toàn bộ khoá học = **4 truy vấn cố
   * định**, không phụ thuộc N.
   */
  async listForUser(userId: string): Promise<Record<'courses', CourseSummary[]>> {
    const courses = await this.courses.findManyForUser(userId);
    if (courses.length === 0) return { courses: [] };

    const courseIds = courses.map((c) => c.id);
    const [lessonCounts, documentCounts, completedCounts] = await Promise.all([
      this.courses.lessonCounts(courseIds),
      this.courses.documentCounts(courseIds),
      this.courses.completedProgressCounts(userId, courseIds),
    ]);

    const lessons = countMap(lessonCounts);
    const documents = countMap(documentCounts);
    const completed = countMap(completedCounts);

    return {
      courses: courses.map((c) => {
        const lessonCount = lessons.get(c.id) ?? 0;
        return {
          id: c.id,
          title: c.title,
          description: c.description,
          language: c.language as 'vi' | 'en',
          status: c.status as CourseStatus,
          progress: { completed: completed.get(c.id) ?? 0, total: lessonCount },
          documentCount: documents.get(c.id) ?? 0,
          lessonCount,
          updatedAt: c.updatedAt.toISOString(),
          code: c.code,
          coverImage: c.coverImage,
          access: c.ownerId === userId ? ('OWNER' as const) : ('VIEWER' as const),
          ownerName: c.ownerId === userId ? null : c.owner.displayName,
        };
      }),
    };
  }

  /**
   * Tạo khoá học trong hạn mức. Kiểm tra và ghi đều nằm trong transaction của
   * `usage.consume()`, nên hai request đồng thời không cùng lọt qua một suất cuối.
   */
  async create(userId: string, input: CreateCourseInput): Promise<CourseDetail> {
    const course = await this.usage.consume(userId, 'COURSES_CREATED', (tx) =>
      this.courses.create(
        {
          ownerId: userId,
          title: input.title,
          description: input.description ?? null,
          language: input.language as 'vi' | 'en',
        },
        tx,
      ),
    );
    return this.toDetail(userId, course);
  }

  async patch(userId: string, courseId: string, input: PatchCourseInput): Promise<CourseDetail> {
    await this.assertWritable(courseId, userId);
    // Prisma bỏ qua field `undefined`, nên không cần đọc trước rồi điền lại giá trị cũ —
    // và làm vậy còn ghi đè thay đổi của request song song bằng dữ liệu đã cũ.
    const updated = await this.courses.update(courseId, {
      title: input.title,
      description: input.description,
      status: input.status as CourseStatus | undefined,
      code: input.code,
      coverImage: input.coverImage,
    });
    return this.toDetail(userId, updated);
  }

  async getDetail(userId: string, courseId: string): Promise<CourseDetail> {
    const course = await this.courses.findReadable(courseId, userId);
    if (!course) throw ApiError.notFound('Không tìm thấy khóa học.');
    return this.toDetail(userId, course, course.owner.displayName);
  }

  /** Lọc quyền ở tầng repository — chống IDOR (AGENTS.md). Chỉ chủ, khoá chưa đóng băng. */
  private async assertWritable(courseId: string, userId: string): Promise<CourseRow> {
    const course = await this.courses.findWritable(courseId, userId);
    if (!course) throw ApiError.notFound('Không tìm thấy khóa học.');
    return course;
  }

  private async toDetail(
    userId: string,
    course: CourseRow,
    ownerName?: string,
  ): Promise<CourseDetail> {
    const [totalLessons, completedLessons, scores] = await Promise.all([
      this.courses.countLessons(course.id),
      this.courses.countCompletedProgress(userId, course.id),
      // `aggregate` để Postgres tính trung bình. Bản trước `findMany` toàn bộ Submission của
      // khoá học về Node rồi `reduce` — bộ nhớ và thời gian tăng tuyến tính theo số lượt nộp,
      // không có giới hạn trên.
      this.courses.averageScore(userId, course.id),
    ]);

    return {
      id: course.id,
      title: course.title,
      description: course.description,
      language: course.language as 'vi' | 'en',
      status: course.status as CourseStatus,
      createdAt: course.createdAt.toISOString(),
      updatedAt: course.updatedAt.toISOString(),
      code: course.code,
      coverImage: course.coverImage,
      stats: { completedLessons, totalLessons, averageScore: round1(scores._avg.score) },
      access: course.ownerId === userId ? 'OWNER' : 'VIEWER',
      ownerName: course.ownerId === userId ? null : (ownerName ?? null),
      ownerId: course.ownerId === userId ? null : course.ownerId,
      ownerHidden: course.ownerHiddenAt !== null,
    };
  }
}

/** `groupBy` → Map<courseId, số dòng>. */
function countMap(
  rows: Array<{ courseId: string; _count: { _all: number } }>,
): Map<string, number> {
  return new Map(rows.map((r) => [r.courseId, r._count._all]));
}

/** Làm tròn 1 chữ số thập phân, giữ `null` khi chưa có dữ liệu. */
export function round1(value: number | null | undefined): number | null {
  return value == null ? null : Math.round(value * 10) / 10;
}
