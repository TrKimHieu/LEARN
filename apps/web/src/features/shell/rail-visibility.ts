/**
 * Cột phải "Việc hôm nay" (docs/adr/0002): ẩn ở màn cần tập trung (đọc bài, luyện tập, ôn, tạo khóa)
 * và ở admin (cần bề rộng).
 */
export function showRail(pathname: string): boolean {
  if (pathname.startsWith('/admin') || pathname.startsWith('/review')) return false;
  if (pathname === '/courses/new') return false;
  return !/^\/courses\/[^/]+\/lessons\//.test(pathname);
}
