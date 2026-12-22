import type { QueryClient } from '@tanstack/react-query';

/** Số dư, bảng giá, lịch sử và đơn nạp credit. */
export function refreshCredits(client: QueryClient) {
  return client.invalidateQueries({ queryKey: ['credits'] });
}

/**
 * Sau khi nội dung khóa học đổi: khóa `['courses']` phủ cả danh sách, chi tiết, tài liệu và bài học;
 * tổng quan và số dư credit tính từ cùng dữ liệu đó.
 */
export function refreshCourseData(client: QueryClient) {
  return Promise.all([
    client.invalidateQueries({ queryKey: ['courses'] }),
    client.invalidateQueries({ queryKey: ['progress'] }),
    refreshCredits(client),
  ]);
}
