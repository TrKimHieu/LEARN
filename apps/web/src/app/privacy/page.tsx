import type { Metadata } from 'next';
import { LegalPage, type LegalSection } from '../_legal/legal-page';

export const metadata: Metadata = { title: 'Chính sách quyền riêng tư' };

const UPDATED = '25/12/2026';

const SECTIONS: LegalSection[] = [
  {
    title: 'Dữ liệu chúng tôi thu thập',
    items: [
      'Thông tin tài khoản: email, tên hiển thị, mật khẩu (chỉ lưu dạng băm, không ai đọc được).',
      'Nội dung bạn tạo hoặc tải lên: tài liệu, ảnh chụp tài liệu, khóa học, bài học, bộ thẻ, thẻ ghi nhớ.',
      'Dữ liệu học tập: tiến độ, kết quả bài tập, lịch ôn tập, chuỗi ngày học, phiên tập trung.',
      'Dữ liệu kỹ thuật: địa chỉ IP và loại thiết bị khi đăng nhập, dùng để bảo vệ tài khoản.',
      'Báo cáo lỗi của ứng dụng di động: loại lỗi, phiên bản ứng dụng, kiểu máy, hệ điều hành và một mã cài đặt ngẫu nhiên. Không kèm email, mật khẩu hay nội dung học.',
      'Góp ý và báo cáo vi phạm bạn tự gửi trong ứng dụng.',
      'Giọng nói: chỉ khi bạn bấm nút micro để trả lời. Dịch vụ nhận dạng giọng nói của thiết bị (Google hoặc Apple) chuyển thành chữ; LEARN chỉ nhận chữ, không lưu âm thanh.',
      'Camera và ảnh: chỉ khi bạn chụp hoặc chọn ảnh để trích chữ, làm ảnh khóa học hoặc ảnh đại diện. Ảnh đại diện chỉ mình bạn thấy.',
      'Mã thông báo của thiết bị, dùng để gửi thông báo đến máy bạn.',
      'Bluetooth và NFC: chỉ để chia sẻ, nhận link khóa học với máy hoặc thẻ ở gần. LEARN không dùng Bluetooth để xác định vị trí.',
    ],
  },
  {
    title: 'Chúng tôi dùng dữ liệu để làm gì',
    items: [
      'Cung cấp tính năng: tạo khóa học từ tài liệu, tạo thẻ ghi nhớ, lên lịch ôn tập, thống kê tiến độ.',
      'Gửi email cần thiết: mã xác minh email, mã đặt lại mật khẩu. Không gửi quảng cáo.',
      'Gửi thông báo nhắc ôn tập trên thiết bị nếu bạn bật.',
      'Bảo mật: chống đăng nhập trái phép, giới hạn số lần thử.',
    ],
  },
  {
    title: 'Chia sẻ với bên thứ ba',
    items: [
      'Chúng tôi không bán dữ liệu của bạn và không dùng cho quảng cáo.',
      'Khi bạn dùng tính năng AI, nội dung tài liệu và bài học liên quan được gửi tới OpenAI để tạo bài học, bài tập và thẻ. Ứng dụng di động hỏi bạn đồng ý trước lần gửi đầu tiên.',
      'Khóa học bạn chia sẻ được gửi tới OpenAI để kiểm tra nội dung không phù hợp.',
      'Câu trả lời tự luận có thể được gửi tới Google (Gemini) để so với đáp án.',
      'Máy chủ và cơ sở dữ liệu đặt tại Amazon Web Services (khu vực Sydney, Úc).',
      'Báo cáo lỗi của ứng dụng di động được gửi tới Sentry để tìm và sửa lỗi.',
      'Email được gửi qua dịch vụ Gmail của Google.',
      'Bạn bè trong mục Bạn học chỉ thấy tên hiển thị và thống kê học; bạn có thể ẩn mình khỏi bảng xếp hạng.',
    ],
  },
  {
    title: 'Bảo mật',
    items: [
      'Dữ liệu truyền qua HTTPS. Mật khẩu băm bằng Argon2id. Phiên đăng nhập trên điện thoại lưu trong kho khóa của hệ điều hành.',
    ],
  },
  {
    title: 'Quyền của bạn và xóa tài khoản',
    items: [
      'Bạn xem và sửa thông tin tài khoản trong mục Cài đặt.',
      'Bạn xóa tài khoản trong ứng dụng hoặc trên web (/delete-account): Cài đặt → Xóa tài khoản. Tài khoản bị khóa ngay, thông tin cá nhân (email, tên, ảnh đại diện) bị xóa, mọi phiên đăng nhập và thiết bị nhận thông báo bị gỡ; khóa học, bộ thẻ và link chia sẻ của bạn bị gỡ, người được chia sẻ nhận thông báo.',
    ],
  },
  {
    title: 'Trẻ em',
    items: ['Ứng dụng không dành cho trẻ dưới 13 tuổi.'],
  },
  {
    title: 'Liên hệ',
    items: [
      'Gửi câu hỏi về quyền riêng tư tới trankimhieu0506@gmail.com hoặc qua mục Góp ý trong ứng dụng. Khi chính sách thay đổi, ngày cập nhật ở đầu trang sẽ đổi theo.',
    ],
  },
];

/** Chính sách quyền riêng tư — URL công khai bắt buộc khi đăng ứng dụng lên Google Play / App Store. */
export default function PrivacyPage() {
  return (
    <LegalPage
      title="Chính sách quyền riêng tư"
      updated={UPDATED}
      intro="LEARN là ứng dụng học tập biến tài liệu của bạn thành bài học và thẻ ghi nhớ. Trang này nói rõ ứng dụng thu thập dữ liệu gì, dùng để làm gì và bạn kiểm soát dữ liệu đó thế nào."
      sections={SECTIONS}
    />
  );
}
