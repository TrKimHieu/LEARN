import { z } from 'zod';
import { courseAccessSchema } from './sharing';

export const courseStatusSchema = z.enum(['DRAFT', 'READY', 'ARCHIVED']);
export type CourseStatus = z.infer<typeof courseStatusSchema>;

// Message tiếng Việt: các chuỗi này hiển thị thẳng cho người dùng ở form tạo
// khóa học, mặc định của Zod là tiếng Anh ("Too small: expected string…").
const courseTitleSchema = z
  .string()
  .min(1, { message: 'Vui lòng nhập tên khóa học.' })
  .max(200, { message: 'Tên khóa học tối đa 200 ký tự.' });
const courseDescriptionSchema = z
  .string()
  .max(2000, { message: 'Mô tả tối đa 2000 ký tự.' })
  .optional()
  .nullable();

/** Tên viết tắt trên thanh đầu màn Học: đủ chỗ cho mã môn như "IE104". */
export const COURSE_CODE_MAX = 8;

/** Tên viết tắt tự rút: mã môn trong tên nếu có (IE104), không thì chữ đầu của tối đa 4 từ. */
export function courseCode(title: string): string {
  const code = /(?<![\p{L}\d])\p{L}{2,4}\d{1,4}(?![\p{L}\d])/u.exec(title)?.[0];
  // Không dùng `toLocaleUpperCase`: trên Android (Hermes) mỗi lần gọi mất vài ms, tiếng Việt không cần.
  if (code) return code.toUpperCase();
  const words = title.match(/\p{L}[\p{L}\d]*/gu) ?? [];
  const short =
    words.length === 1
      ? words[0]!.slice(0, 4)
      : words
          .slice(0, 4)
          .map((w) => w[0])
          .join('');
  return short.toUpperCase() || 'KH';
}

// shortcut: ảnh bìa và ảnh đại diện là data URL nằm thẳng trong DB (app thu về 192px, khoảng 10 KB) để xem được
// khi mất mạng; cần ảnh lớn hơn thì chuyển sang object storage.
export const smallImageSchema = z
  .string()
  .max(50_000, { message: 'Ảnh quá lớn.' })
  .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/, { message: 'Ảnh không hợp lệ.' });

export const createCourseSchema = z
  .object({
    title: courseTitleSchema,
    description: courseDescriptionSchema,
    language: z.enum(['vi', 'en']).default('vi'),
  })
  .strict();

export const patchCourseSchema = z
  .object({
    title: courseTitleSchema.optional(),
    description: z
      .string()
      .max(2000, { message: 'Mô tả tối đa 2000 ký tự.' })
      .nullable()
      .optional(),
    status: courseStatusSchema.optional(),
    /** Tên viết tắt; null hoặc để trống = tự rút từ tên khoá. */
    code: z
      .string()
      .trim()
      .max(COURSE_CODE_MAX, { message: `Tên viết tắt tối đa ${COURSE_CODE_MAX} ký tự.` })
      .transform((v) => v || null)
      .nullable()
      .optional(),
    /** Ảnh khoá; null = dùng bìa mặc định. */
    coverImage: smallImageSchema.nullable().optional(),
  })
  .strict();

export const reorderLessonsSchema = z
  .object({
    lessonIds: z.array(z.string().uuid()).min(1),
  })
  .strict();

export const courseSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  language: z.enum(['vi', 'en']),
  status: courseStatusSchema,
  progress: z.object({ completed: z.number().int(), total: z.number().int() }),
  documentCount: z.number().int(),
  lessonCount: z.number().int(),
  updatedAt: z.string(),
  code: z.string().nullable().optional(),
  coverImage: z.string().nullable().optional(),
  access: courseAccessSchema,
  /** Tên chủ khoá học; null khi người xem là chủ. */
  ownerName: z.string().nullable(),
});

export const courseDetailSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  language: z.enum(['vi', 'en']),
  status: courseStatusSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  code: z.string().nullable().optional(),
  coverImage: z.string().nullable().optional(),
  stats: z.object({
    completedLessons: z.number().int(),
    totalLessons: z.number().int(),
    averageScore: z.number().nullable(),
  }),
  access: courseAccessSchema,
  ownerName: z.string().nullable(),
  /** Chủ khoá, để người được chia sẻ chặn được; null khi người xem là chủ. */
  ownerId: z.string().nullable().optional(),
  /** Chủ đã gỡ khoá khỏi danh sách của mình (đóng băng). */
  ownerHidden: z.boolean(),
});

export type CreateCourseInput = z.infer<typeof createCourseSchema>;
export type PatchCourseInput = z.infer<typeof patchCourseSchema>;
export type ReorderLessonsInput = z.infer<typeof reorderLessonsSchema>;
export type CourseSummary = z.infer<typeof courseSummarySchema>;
export type CourseDetail = z.infer<typeof courseDetailSchema>;
