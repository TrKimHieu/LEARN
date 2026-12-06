import { cn } from '@/components/ui/cn';

/**
 * Dấu hiệu thương hiệu LEARN — mascot Circle nhô lên từ góc dưới phải trong ô giấy kem.
 *
 * Cùng hoạ tiết với `apps/mobile/assets/logo/learn-mark.svg` và bản đầy đủ có chữ ở
 * `learn-logo.svg` (README). Bản ở đây bỏ chữ "LEARN" chạy theo cung vì cỡ 28–56px
 * không đọc được chữ, và chữ đã có sẵn cạnh logo ở mọi chỗ gọi.
 *
 * SVG tĩnh viết tay, không phải `<Mascot>` động (ADR 007): favicon không chạy JavaScript,
 * logo phải có ở lần vẽ đầu tiên, và một nhân vật chớp mắt ở thanh điều hướng trên mọi màn
 * sẽ kéo mắt khỏi nội dung. Muốn thấy nhân vật động thì ở hero, empty state, tiến độ AI Job
 * hoặc màn lỗi — đúng bốn vị trí HANDBOOK §13.1 cho phép.
 *
 * Logo giữ nguyên cặp màu thương hiệu ở cả hai tông — giấy kem (`fill-paper`) và xanh than
 * (`fill-block-ink`). Không đảo theo tông như chữ: đảo sẽ thành xanh than trên nền tối.
 * `tone` được giữ trong chữ ký chỉ để các chỗ gọi cũ không vỡ.
 *
 * `app/icon.svg` (favicon) phải đồng bộ tay với file này.
 *
 * Id clip cố định (không dùng `useId`) để component chạy được trong Server Component.
 * Nhiều logo trên một trang dùng chung một định nghĩa y hệt — trùng id vô hại.
 */
export function LogoMark({
  size = 28,
  className,
}: {
  size?: number;
  /** Không còn tác dụng từ ADR 014 — logo cố định màu ở mọi nền. */
  tone?: 'light' | 'dark';
  className?: string;
}) {
  const clipId = 'learn-mark-clip';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={cn('shrink-0', className)}
      // Mọi chỗ gọi đều có chữ "LEARN" hoặc nhãn riêng kèm theo — hình là trang trí.
      aria-hidden="true"
      focusable="false"
    >
      <rect x="3.125" y="3.125" width="93.75" height="93.75" rx="20.5" className="fill-paper" />
      <clipPath id={clipId}>
        <rect x="3.125" y="3.125" width="93.75" height="93.75" rx="20.5" />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <circle cx="64.45" cy="68.36" r="48.83" className="fill-block-ink" />
        <ellipse
          cx="44.43"
          cy="57.13"
          rx="5.66"
          ry="11.52"
          transform="rotate(-28 44.43 57.13)"
          className="fill-paper"
        />
        <ellipse
          cx="68.85"
          cy="41.02"
          rx="5.66"
          ry="11.52"
          transform="rotate(-38 68.85 41.02)"
          className="fill-paper"
        />
      </g>
    </svg>
  );
}
