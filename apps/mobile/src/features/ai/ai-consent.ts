import { useOffline } from '@/features/offline/offline-provider';
import { confirmAction } from '@/lib/dialog';
import { tr } from '@/i18n';

const KEY = 'learn.aiConsent.openai';

/**
 * Apple 5.1.2(i): phải được đồng ý rõ ràng trước khi gửi dữ liệu người dùng cho AI bên thứ ba.
 * Hỏi một lần cho mỗi tài khoản trên máy (kv riêng theo tài khoản). Đổi nhà cung cấp thì đổi cả
 * `KEY`, câu hỏi và chính sách ở `apps/web/src/app/privacy`.
 */
export function useAiConsent(): () => Promise<void> {
  const { kv } = useOffline();
  return async () => {
    if (await kv?.get(KEY)) return;
    const agreed = await confirmAction({
      title: tr('Gửi tài liệu cho AI?'),
      message: tr(
        'Nội dung tài liệu và bài học bạn chọn sẽ được gửi tới OpenAI để tạo bài học, bài tập và thẻ.',
      ),
      confirmLabel: tr('Đồng ý'),
      destructive: false,
    });
    if (!agreed) throw new Error(tr('Bạn chưa đồng ý gửi tài liệu cho AI.'));
    await kv?.set(KEY, '1');
  };
}
