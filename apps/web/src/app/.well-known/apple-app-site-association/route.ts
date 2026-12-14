import { appleAppSiteAssociation } from '@/lib/apple-app-site-association';

// Đọc env lúc chạy như assetlinks.json: thêm Team ID không cần build lại image.
export const dynamic = 'force-dynamic';

export function GET() {
  return Response.json(appleAppSiteAssociation(process.env.APPLE_TEAM_ID));
}
