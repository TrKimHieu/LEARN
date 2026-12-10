/**
 * Nội dung `/.well-known/assetlinks.json`: Android đối chiếu chứng chỉ ký app với danh sách này trước
 * khi mở link web thẳng trong app. Chưa cấu hình thì không nhận app nào.
 */
export function assetLinks(fingerprints: string | undefined) {
  const certs = (fingerprints ?? '')
    .split(',')
    .map((f) => f.trim().toUpperCase())
    .filter((f) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(f));
  if (certs.length === 0) return [];
  return [
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: 'com.learnapp.mobile',
        sha256_cert_fingerprints: certs,
      },
    },
  ];
}
