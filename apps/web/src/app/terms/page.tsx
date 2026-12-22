import type { Metadata } from 'next';
import { LegalPage, type LegalSection } from '../_legal/legal-page';

export const metadata: Metadata = { title: 'Điều khoản sử dụng' };

const UPDATED = '22/12/2026';

// shortcut: bản nháp do kỹ sư viết, cần chủ sản phẩm/pháp lý duyệt trước khi phát hành.
const SECTIONS: LegalSection[] = [
  {
    title: 'Chấp nhận điều khoản',
    items: [
      'Khi tạo tài khoản hoặc dùng LEARN trên web và điện thoại, bạn đồng ý với các điều khoản này và Chính sách quyền riêng tư.',
      'Bạn cần từ 13 tuổi trở lên để dùng ứng dụng.',
    ],
  },
  {
    title: 'Tài khoản',
    items: [
      'Bạn chịu trách nhiệm giữ bí mật mật khẩu và mọi hoạt động trên tài khoản của mình.',
      'Bạn có thể xóa tài khoản bất cứ lúc nào trong Cài đặt → Xóa tài khoản.',
    ],
  },
  {
    title: 'Nội dung của bạn',
    items: [
      'Bạn giữ quyền với tài liệu và nội dung mình tải lên hoặc tạo ra. Bạn cho phép LEARN lưu trữ và xử lý nội dung đó (kể cả bằng AI) chỉ để cung cấp tính năng cho bạn.',
      'Chỉ tải lên nội dung bạn có quyền sử dụng. Không tải lên nội dung vi phạm bản quyền hay pháp luật.',
      'Nội dung do AI tạo có thể sai. Hãy tự kiểm tra trước khi dựa vào.',
    ],
  },
  {
    title: 'Chia sẻ và hành vi bị cấm',
    items: [
      'LEARN không chấp nhận nội dung phản cảm, khiêu dâm, bạo lực, thù ghét, quấy rối, lừa đảo hay xâm phạm quyền riêng tư của người khác, cũng như người dùng có hành vi lạm dụng.',
      'Không dùng ứng dụng để gửi thư rác, dò quét, phá hoại hệ thống hay truy cập dữ liệu của người khác.',
      'Bạn có thể báo cáo nội dung hoặc chặn người dùng vi phạm. Chúng tôi xem xét báo cáo trong vòng 24 giờ, có thể gỡ nội dung và khóa tài khoản vi phạm mà không cần báo trước.',
    ],
  },
  {
    title: 'Credit',
    items: [
      'Tạo khóa học, chương và bộ thẻ bằng AI cần credit. Giá từng thao tác và từng gói nạp nằm ở trang Credit và có thể thay đổi, không ảnh hưởng credit đã nạp.',
      'Credit không hết hạn, không đổi lại thành tiền và không chuyển cho người khác.',
      'Nếu AI không tạo được nội dung, credit của lượt đó được hoàn lại. Nếu bạn dừng khi AI đã bắt đầu, credit không được hoàn.',
      'Chuyển khoản sai nội dung hoặc số tiền có thể chưa được cộng tự động. Hãy liên hệ để được xử lý.',
      'Xóa tài khoản sẽ xóa luôn credit còn lại.',
    ],
  },
  {
    title: 'Giới hạn trách nhiệm',
    items: [
      'Ứng dụng được cung cấp "nguyên trạng". Chúng tôi cố gắng duy trì dịch vụ ổn định nhưng không bảo đảm dịch vụ luôn liên tục hay không có lỗi.',
    ],
  },
  {
    title: 'Thay đổi và liên hệ',
    items: [
      'Khi điều khoản thay đổi, ngày cập nhật ở đầu trang sẽ đổi theo. Tiếp tục dùng ứng dụng nghĩa là bạn đồng ý với bản mới.',
      'Gửi câu hỏi hoặc khiếu nại tới trankimhieu0506@gmail.com hoặc qua mục Góp ý trong ứng dụng.',
    ],
  },
];

/** Điều khoản sử dụng (EULA) — App Store yêu cầu với ứng dụng có nội dung người dùng chia sẻ. */
export default function TermsPage() {
  return (
    <LegalPage
      title="Điều khoản sử dụng"
      updated={UPDATED}
      intro="Các điều khoản dưới đây áp dụng khi bạn dùng LEARN, ứng dụng biến tài liệu của bạn thành bài học và thẻ ghi nhớ."
      sections={SECTIONS}
    />
  );
}
