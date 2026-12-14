import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui';
import { LegalPage, type LegalSection } from '../_legal/legal-page';

export const metadata: Metadata = { title: 'Xóa tài khoản' };

/** URL công khai cho mục "Xóa dữ liệu" của Google Play: xóa được trên web, không cần cài ứng dụng. */
const SECTIONS: LegalSection[] = [
  {
    title: 'Cách xóa',
    items: [
      'Đăng nhập LEARN trên web bằng tài khoản cần xóa.',
      'Vào Cài đặt → Xóa tài khoản, nhập mật khẩu để xác nhận. Trong ứng dụng điện thoại: Cài đặt → Xóa tài khoản.',
      'Quên mật khẩu thì đặt lại ở trang đăng nhập trước.',
    ],
  },
  {
    title: 'Dữ liệu bị xóa',
    items: [
      'Tài khoản bị khóa ngay; email và tên hiển thị bị xóa.',
      'Mọi phiên đăng nhập, thiết bị nhận thông báo và thông báo bị gỡ.',
      'Khóa học, bộ thẻ và link chia sẻ của bạn bị gỡ; người được chia sẻ nhận thông báo.',
    ],
  },
  {
    title: 'Dữ liệu được giữ lại',
    items: [
      'Lịch sử học (bài làm, lượt ôn thẻ) còn lại gắn với tài khoản đã ẩn danh, không còn email hay tên.',
      'Nhật ký bảo mật (thời điểm xóa, địa chỉ IP) được giữ để phòng lạm dụng.',
      'Tệp tài liệu gốc chỉ nằm trên điện thoại của bạn; gỡ ứng dụng để xóa chúng.',
    ],
  },
];

export default function DeleteAccountInfoPage() {
  return (
    <LegalPage
      title="Xóa tài khoản LEARN"
      updated="15/12/2026"
      intro={
        <>
          Bạn có thể xóa tài khoản LEARN và dữ liệu kèm theo bất cứ lúc nào, ngay trên web.
          <ButtonLink href="/login?next=/settings%23xoa-tai-khoan" className="mt-4 flex w-fit">
            Đăng nhập để xóa tài khoản
          </ButtonLink>
        </>
      }
      sections={SECTIONS}
    />
  );
}
