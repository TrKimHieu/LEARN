import { assetLinks } from '@/lib/asset-links';

// Đọc env lúc chạy: một image dùng cho mọi host, thêm chứng chỉ không cần build lại.
export const dynamic = 'force-dynamic';

export function GET() {
  return Response.json(assetLinks(process.env.ANDROID_APP_CERT_SHA256));
}
