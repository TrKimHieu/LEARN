import type { Metadata } from 'next';
import Link from 'next/link';
import { ButtonLink } from '@/components/ui';
import { Brand } from '@/features/shell/brand';

export const metadata: Metadata = { title: 'Chính sách quyền riêng tư' };

const UPDATED = '06/12/2026';

const SECTIONS: { title: string; items: string[] }[] = [
  {
    title: 'Dữ liệu chúng tôi thu thập',
    items: [
      'Thông tin tài khoản: email, tên hiển thị, mật khẩu (chỉ lưu dạng băm, không ai đọc được).',
      'Nội dung bạn tạo hoặc tải lên: tài liệu, ảnh chụp tài liệu, khóa học, bài học, bộ thẻ, thẻ ghi nhớ.',
      'Dữ liệu học tập: tiến độ, kết quả bài tập, lịch ôn tập, chuỗi ngày học, phiên tập trung.',
      'Dữ liệu kỹ thuật: địa chỉ IP và loại thiết bị khi đăng nhập, dùng để bảo vệ tài khoản.',
      'Góp ý bạn tự gửi trong ứng dụng.',
    ],
  },
  {
    title: 'Chúng tôi dùng dữ liệu để làm gì',
    items: [
      'Cung cấp tính năng: tạo khóa học từ tài liệu, sinh thẻ ghi nhớ, lên lịch ôn tập, thống kê tiến độ.',
      'Gửi email cần thiết: mã xác minh email, mã đặt lại mật khẩu. Không gửi quảng cáo.',
      'Gửi thông báo nhắc ôn tập trên thiết bị nếu bạn bật.',
      'Bảo mật: chống đăng nhập trái phép, giới hạn số lần thử.',
    ],
  },
  {
    title: 'Chia sẻ với bên thứ ba',
    items: [
      'Chúng tôi không bán dữ liệu của bạn và không dùng cho quảng cáo.',
      'Khi bạn dùng tính năng AI, nội dung tài liệu liên quan được gửi tới nhà cung cấp mô hình AI để xử lý rồi trả kết quả về.',
      'Máy chủ và cơ sở dữ liệu đặt tại Amazon Web Services (khu vực Sydney, Úc).',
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
      'Bạn xóa tài khoản ngay trong ứng dụng: Cài đặt → Xóa tài khoản. Tài khoản bị khóa ngay, thông tin cá nhân (email, tên) bị xóa, mọi phiên đăng nhập bị thu hồi; nội dung học tập không còn truy cập được.',
    ],
  },
  {
    title: 'Trẻ em',
    items: ['Ứng dụng không dành cho trẻ dưới 13 tuổi.'],
  },
  {
    title: 'Liên hệ',
    items: [
      'Gửi câu hỏi về quyền riêng tư qua mục Góp ý trong ứng dụng. Khi chính sách thay đổi, ngày cập nhật ở đầu trang sẽ đổi theo.',
    ],
  },
];

/** Chính sách quyền riêng tư — URL công khai bắt buộc khi đăng ứng dụng lên Google Play / App Store. */
export default function PrivacyPage() {
  return (
    <main className="min-h-dvh bg-app px-4 py-8 sm:px-6 sm:py-12">
      <article className="mx-auto max-w-2xl">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" className="rounded-md focus-ring">
            <Brand />
          </Link>
          <ButtonLink href="/" variant="ghost" size="sm">
            Về ứng dụng
          </ButtonLink>
        </header>
        <h1 className="mt-8 font-display text-3xl font-bold text-fg">Chính sách quyền riêng tư</h1>
        <p className="mt-2 text-sm text-fg-subtle">Cập nhật {UPDATED}</p>
        <p className="mt-6 leading-relaxed text-fg-muted">
          LEARN là ứng dụng học tập biến tài liệu của bạn thành bài học và thẻ ghi nhớ. Trang này
          nói rõ ứng dụng thu thập dữ liệu gì, dùng để làm gì và bạn kiểm soát dữ liệu đó thế nào.
        </p>
        {SECTIONS.map((s) => (
          <section key={s.title} className="mt-8">
            <h2 className="font-display text-xl font-semibold text-fg">{s.title}</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-fg-muted">
              {s.items.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
          </section>
        ))}
      </article>
    </main>
  );
}
