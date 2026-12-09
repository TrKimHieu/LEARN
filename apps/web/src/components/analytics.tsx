import Script from 'next/script';
import { connection } from 'next/server';
import { GA_ID_PATTERN } from '@/lib/analytics';

/**
 * Nạp Google Analytics 4 khi đặt `GA_MEASUREMENT_ID` (dạng `G-XXXXXXXXXX`) cho container web.
 * Đọc biến lúc chạy chứ không lúc build, nên đổi ID chỉ cần khởi động lại, không build lại image.
 * Để trống hoặc sai định dạng thì không nạp gì (localhost, staging không muốn đo).
 */
export async function Analytics() {
  await connection();
  const id = process.env.GA_MEASUREMENT_ID?.trim();
  if (!id || !GA_ID_PATTERN.test(id)) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
      <Script id="ga4-init" strategy="afterInteractive">{`
        window.dataLayer = window.dataLayer || [];
        window.gtag = function () { window.dataLayer.push(arguments); };
        window.gtag('js', new Date());
        window.gtag('config', '${id}');
      `}</Script>
    </>
  );
}
