import type { CourseDetail } from '@learn/contracts';

/**
 * Vai trò của người xem trên khoá học (chia sẻ khoá học). Người được chia sẻ chỉ học; chủ đã gỡ
 * khoá khỏi danh sách (đóng băng) cũng không sửa được cho tới khi "Hiện lại".
 */
export function courseRole(course: Pick<CourseDetail, 'access' | 'ownerHidden'>) {
  const isViewer = course.access === 'VIEWER';
  return { canEdit: !isViewer && !course.ownerHidden, isViewer, hidden: course.ownerHidden };
}
