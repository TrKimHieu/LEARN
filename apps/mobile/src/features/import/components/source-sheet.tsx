import { useState } from 'react';
import { Button, Field, IconTile, Sheet, SHEET_CLOSE_MS, TileRow } from '@/components/ui';
import type { useImport } from '../use-import';
import { tr } from '@/i18n';

const SOURCES = [
  { key: 'file', text: tr('Tệp'), label: tr('Tệp hoặc Google Drive'), icon: 'file' },
  { key: 'library', text: tr('Ảnh'), label: tr('Thư viện ảnh'), icon: 'image' },
  { key: 'camera', text: tr('Chụp'), label: tr('Chụp ảnh'), icon: 'camera' },
  { key: 'link', text: tr('Link'), label: tr('Link bài viết'), icon: 'link' },
] as const;

/** Dán cả link hay chỉ gõ tên miền đều được; `http://` nâng lên `https://` vì máy chủ chỉ đọc HTTPS. */
function articleUrl(input: string): string | null {
  const url = `https://${input.trim().replace(/^https?:\/\//i, '')}`;
  return /^https:\/\/[^\s/]+\.[^\s/]+\S*$/.test(url) ? url : null;
}

/** Bảng chọn nguồn tài liệu: tệp, ảnh, chụp, link. Chọn xong tự đóng rồi mới mở bộ chọn của máy. */
export function SourceSheet({
  open,
  onClose,
  imp,
}: {
  open: boolean;
  onClose: () => void;
  imp: Pick<ReturnType<typeof useImport>, 'start' | 'startCamera' | 'startLibrary' | 'startUrl'>;
}) {
  /** Đang gõ link; null = chưa chọn nguồn Link. */
  const [link, setLink] = useState<string | null>(null);
  const close = () => {
    onClose();
    setLink(null);
  };
  /** Đợi bảng đóng hẳn: iOS không mở được bộ chọn tệp hay camera khi bảng còn đang trượt xuống. */
  const afterClose = (run: () => unknown) => {
    close();
    setTimeout(() => void run(), SHEET_CLOSE_MS);
  };
  const pick = (key: (typeof SOURCES)[number]['key']) => {
    if (key === 'link') return setLink((v) => (v === null ? '' : null));
    afterClose(
      key === 'camera' ? imp.startCamera : key === 'library' ? imp.startLibrary : imp.start,
    );
  };
  return (
    <Sheet open={open} onClose={close}>
      <TileRow>
        {SOURCES.map((src) => (
          <IconTile
            key={src.key}
            icon={src.icon}
            text={src.text}
            label={src.label}
            active={src.key === 'link' && link !== null}
            onPress={() => pick(src.key)}
          />
        ))}
      </TileRow>
      {link !== null && (
        <>
          <Field
            label={tr('Link bài viết')}
            value={link}
            onChangeText={setLink}
            placeholder="https://"
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
          />
          <Button
            label={tr('Đọc bài viết')}
            fullWidth
            disabled={!articleUrl(link)}
            onPress={() => afterClose(() => imp.startUrl(articleUrl(link)!))}
          />
        </>
      )}
    </Sheet>
  );
}
