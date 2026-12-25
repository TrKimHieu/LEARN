import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { DocumentList as DocumentItem } from '@/contracts';
import {
  Badge,
  Card,
  Divider,
  ErrorState,
  Icon,
  InlineError,
  LoadingState,
  MenuGroup,
  MenuItem,
  Sheet,
  Txt,
} from '@/components/ui';
import { confirmAction } from '@/lib/dialog';
import {
  useDeleteDocument,
  useLocalSources,
  useReattachSource,
  type LocalSource,
} from '../source-files-api';
import { errorText } from '@/lib/api-client';
import { formatSize, humanizeCode, relativeTime } from '@/lib/format';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';
import { serverText } from '@/i18n/server-text';

const STATUS_LABEL: Record<string, string> = {
  PENDING: tr('Chờ tải lên'),
  UPLOADED: tr('Đã tải lên'),
  EXTRACTING: tr('Đang trích xuất'),
  EXTRACTED: tr('Đã trích xuất'),
  FAILED: tr('Lỗi'),
};

/**
 * Danh sách tài liệu của khoá kèm trạng thái trích xuất. Màn truyền kết quả query vào (query thuộc
 * `courses-api`, cùng key với web) để màn và danh sách dùng chung một nguồn.
 */
export function DocumentList({
  courseId,
  documents,
  isLoading,
  error,
  onRetry,
}: {
  courseId: string;
  documents: DocumentItem[] | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}) {
  if (isLoading) return <LoadingState rows={2} height={56} label={tr('Đang tải tài liệu')} />;
  if (error) {
    return (
      <ErrorState
        title={tr('Không tải được tài liệu')}
        description={errorText(error, tr('Vui lòng thử lại.'))}
        onRetry={onRetry}
      />
    );
  }
  if (!documents) return null;
  if (documents.length === 0) {
    return (
      <Txt variant="small" tone="subtle" style={{ textAlign: 'center' }}>
        {tr('Chưa có tài liệu nào trong khoá này.')}
      </Txt>
    );
  }
  return <DocumentCard courseId={courseId} documents={documents} />;
}

function DocumentCard({ courseId, documents }: { courseId: string; documents: DocumentItem[] }) {
  const local = useLocalSources();
  const byId = new Map((local.data ?? []).map((s) => [s.documentId, s]));
  return (
    <Card padded={false}>
      {documents.map((doc, i) => (
        <View key={doc.id}>
          {i > 0 && <Divider />}
          <DocumentRow courseId={courseId} doc={doc} source={byId.get(doc.id)} />
        </View>
      ))}
    </Card>
  );
}

/**
 * Cả dòng chạm được, mở bảng việc của tài liệu. Tài liệu nhập từ máy này có chỉ mục bản sao; tài
 * liệu cũ hoặc từ web thì không có dòng bản gốc (T1-10).
 */
function DocumentRow({
  courseId,
  doc,
  source,
}: {
  courseId: string;
  doc: DocumentItem;
  source?: LocalSource;
}) {
  const p = usePalette();
  const failed = doc.status === 'FAILED';
  const remove = useDeleteDocument();
  const reattach = useReattachSource();
  const [open, setOpen] = useState(false);
  const missing = source && source.status !== 'present' ? source : null;
  const onDelete = async () => {
    setOpen(false);
    const ok = await confirmAction({
      title: tr('Xoá tài liệu này?'),
      message: tr('Tài liệu và bản gốc lưu trên máy (nếu có) sẽ bị xoá.'),
      confirmLabel: tr('Xoá'),
    });
    if (ok) remove.mutate(doc.id);
  };
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr('Tài liệu {0}', doc.filename)}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({ padding: space.md, gap: space.sm, opacity: pressed ? 0.6 : 1 })}
      >
        <View style={styles.row}>
          <Icon name="file" size={20} color={p.fg} />
          <View style={{ flex: 1 }}>
            <Txt variant="smallStrong" numberOfLines={2}>
              {doc.filename}
            </Txt>
            <Txt variant="caption" tone="subtle">
              {formatSize(doc.sizeBytes)}
              {doc.pageCount ? ` · ${doc.pageCount} trang` : ''}
              {doc.createdAt ? ` · ${relativeTime(doc.createdAt)}` : ''}
            </Txt>
          </View>
          {/* Đọc xong là bình thường: chỉ báo khi đang đọc hoặc lỗi. */}
          {doc.status !== 'EXTRACTED' && (
            <Badge
              label={STATUS_LABEL[doc.status] ?? humanizeCode(doc.status)}
              tone={failed ? 'strong' : 'outline'}
              icon={failed ? 'alert' : undefined}
            />
          )}
        </View>
        {failed && doc.errorMessage && (
          <InlineError>{serverText(doc.errorMessage) ?? tr('Không đọc được tệp này.')}</InlineError>
        )}
        {missing && (
          <Txt variant="caption" tone="subtle">
            {tr('Tệp gốc không còn trên máy này')}
          </Txt>
        )}
        {reattach.error && (
          <InlineError>{errorText(reattach.error, tr('Không gắn lại được tệp.'))}</InlineError>
        )}
        {remove.error && (
          <InlineError>
            {errorText(remove.error, tr('Không xoá được tài liệu, vui lòng thử lại.'))}
          </InlineError>
        )}
      </Pressable>
      <Sheet open={open} onClose={() => setOpen(false)}>
        <Txt variant="small" tone="subtle" numberOfLines={1} style={{ textAlign: 'center' }}>
          {doc.filename}
        </Txt>
        <MenuGroup>
          {doc.status === 'EXTRACTED' && (
            <MenuItem
              icon="sparkles"
              label={tr('Tạo thẻ')}
              onPress={() => {
                setOpen(false);
                router.push(routes.generateCardsFrom(courseId, 'document', doc.id));
              }}
            />
          )}
          {missing && (
            <MenuItem
              icon="upload"
              label={tr('Gắn lại tệp')}
              disabled={reattach.isPending}
              onPress={() => {
                setOpen(false);
                reattach.mutate(missing);
              }}
            />
          )}
        </MenuGroup>
        <MenuGroup>
          <MenuItem
            icon="trash"
            label={tr('Xoá tài liệu')}
            tone="bad"
            disabled={remove.isPending}
            onPress={() => void onDelete()}
          />
        </MenuGroup>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
