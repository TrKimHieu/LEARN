import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

/** Mở bảng chia sẻ của máy với ảnh QR: lưu vào ảnh, hoặc gửi thẳng sang app ngân hàng. */
export async function saveQr(url: string, code: string): Promise<void> {
  const file = await File.downloadFileAsync(url, new File(Paths.cache, `QR-${code}.png`), {
    idempotent: true,
  });
  await shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png' });
}
