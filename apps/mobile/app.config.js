const { resolveApiOrigin, resolveEnvironment } = require('./src/lib/config-policy');

/**
 * Android App Links: link khoá học / bộ thẻ của web (cùng origin với API, ADR 017) mở thẳng app.
 * Android chỉ xác nhận khi origin phục vụ `/.well-known/assetlinks.json` (apps/web).
 */
function appLinks(origin) {
  const { protocol, hostname } = new URL(origin);
  if (protocol !== 'https:') return {};
  return {
    intentFilters: [{
      action: 'VIEW',
      autoVerify: true,
      data: ['/courses/', '/decks/', '/share/'].map((pathPrefix) => ({ scheme: 'https', host: hostname, pathPrefix })),
      category: ['BROWSABLE', 'DEFAULT'],
    }],
  };
}

/**
 * iOS Universal Links: cùng các đường dẫn như Android. iOS chỉ xác nhận khi origin phục vụ
 * `/.well-known/apple-app-site-association` có Team ID của app (apps/web, env `APPLE_TEAM_ID`).
 */
function associatedDomains(origin) {
  const { protocol, hostname } = new URL(origin);
  return protocol === 'https:' ? { associatedDomains: [`applinks:${hostname}`] } : {};
}

module.exports = ({ config }) => {
  if (process.env.EAS_BUILD_PROFILE && process.env.APP_ENV &&
    process.env.EAS_BUILD_PROFILE !== process.env.APP_ENV) {
    throw new Error('APP_ENV must match the EAS build profile.');
  }
  const environment = resolveEnvironment(process.env.APP_ENV || process.env.EAS_BUILD_PROFILE ||
    (process.env.NODE_ENV === 'production' ? 'production' : 'development'));
  const origin = resolveApiOrigin(process.env.EXPO_PUBLIC_API_URL, environment);
  return {
    ...config,
    android: { ...config.android, ...appLinks(origin) },
    ios: { ...config.ios, ...associatedDomains(origin) },
    extra: { ...config.extra, appEnvironment: environment },
  };
};
