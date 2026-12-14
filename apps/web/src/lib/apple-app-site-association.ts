/** Đường dẫn web mở thẳng app — giống intent filter Android trong `apps/mobile/app.config.js`. */
const PATHS = ['/courses/*', '/decks/*', '/share/*'];
const BUNDLE_ID = 'com.learnapp.mobile';

/**
 * Nội dung `/.well-known/apple-app-site-association`: iOS đối chiếu Team ID + bundle ID trước khi
 * mở link web trong app. Chưa cấu hình Team ID thì không nhận app nào.
 */
export function appleAppSiteAssociation(teamId: string | undefined) {
  const id = (teamId ?? '').trim().toUpperCase();
  const details = /^[A-Z0-9]{10}$/.test(id)
    ? [{ appIDs: [`${id}.${BUNDLE_ID}`], components: PATHS.map((p) => ({ '/': p })) }]
    : [];
  return { applinks: { details } };
}
