# Nút "Tạo chương này": trạng thái và hiệu ứng

Vì sao: bấm nút xong gần như không thấy gì xảy ra. Chương còn PENDING cho tới khi worker nhận job, nên nút
hiện lại; chương kẹt GENERATING không có nút thử lại.

## Thiết kế (đã duyệt)

| Trạng thái        | Thẻ chương                                     |
| ----------------- | ---------------------------------------------- |
| Chưa tạo          | Nút "Tạo chương này"                           |
| Đang xếp hàng     | Linh vật đang nghĩ, thanh tiến độ              |
| Đang tạo          | Linh vật làm việc, thanh tiến độ theo job      |
| Xong              | Linh vật ăn mừng, các nút bài nảy lên lần lượt |
| Xong một phần     | Thêm "Còn N phần chưa sinh được"               |
| Lỗi / kẹt quá hạn | Lý do ngắn, nút "Thử lại"                      |

Giảm chuyển động: không nảy, chỉ đổi trạng thái.

## API

`GET /courses/:id/path`: chương có job đang chạy trả `status: GENERATING`; thêm `generation`
(`progress`, `queued`, `stuck`, `error`, `missing`), suy ra từ job GENERATE_UNIT mới nhất. Không đổi CSDL.

## Cách làm khác đã bỏ

Để client tự giữ `jobId` từ phản hồi POST: mất khi thoát app và không thấy chương sinh nền.

## Ngoài phạm vi

Web, tạo lại chương/bài đã có.
