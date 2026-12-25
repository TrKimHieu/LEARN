import { StyleSheet, View } from 'react-native';
import {
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  InlineError,
  LoadingState,
  Screen,
  Txt,
} from '@/components/ui';
import {
  useDeleteSource,
  useLocalSources,
  type LocalSource,
} from '@/features/documents/source-files-api';
import { confirmRemoveDownload } from '@/features/offline/confirm-remove-download';
import { useDownloads, useRemoveDownload } from '@/features/offline/downloads-api';
import { errorText } from '@/lib/api-client';
import { confirmAction } from '@/lib/dialog';
import { formatSize } from '@/lib/format';
import { totalBytes } from '@/lib/source-files';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

/** Khoá đã tải và bản sao tệp gốc (T1-9). Xoá ở đây không xoá gì trên server. */
export default function StorageScreen() {
  const local = useLocalSources();
  const remove = useDeleteSource();
  const list = local.data ?? [];
  const saved = useDownloads();
  const downloads = saved.data ?? [];
  const removeDownload = useRemoveDownload();
  const error = local.error ?? saved.error;

  const onDeleteDownload = async (courseId: string) => {
    if (await confirmRemoveDownload()) removeDownload.mutate(courseId);
  };

  const onDelete = async (f: LocalSource) => {
    const ok = await confirmAction({
      title: tr('Xoá bản gốc trên máy?'),
      message: tr('Tài liệu và bài học vẫn giữ nguyên. Bạn có thể gắn lại tệp sau.'),
      confirmLabel: tr('Xoá'),
    });
    if (ok) remove.mutate(f);
  };

  return (
    <Screen width="reading" onRefresh={() => Promise.all([local.refetch(), saved.refetch()])}>
      {downloads.length > 0 && (
        <>
          <Txt variant="heading">{tr('Khoá học đã tải')}</Txt>
          {removeDownload.error && (
            <InlineError>
              {errorText(removeDownload.error, tr('Không xoá được, vui lòng thử lại.'))}
            </InlineError>
          )}
          <Card padded={false}>
            {downloads.map((d, i) => (
              <View key={d.courseId}>
                {i > 0 && <Divider />}
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Txt variant="smallStrong" numberOfLines={2}>
                      {d.title}
                    </Txt>
                    <Txt variant="caption" tone="subtle">
                      {formatSize(d.bytes)}
                    </Txt>
                  </View>
                  <Button
                    label={tr('Xoá')}
                    variant="ghost"
                    size="sm"
                    icon="trash"
                    accessibilityLabel={tr('Xoá bản tải {0}', d.title)}
                    loading={removeDownload.isPending && removeDownload.variables === d.courseId}
                    onPress={() => void onDeleteDownload(d.courseId)}
                  />
                </View>
              </View>
            ))}
          </Card>
        </>
      )}
      {local.isLoading || saved.isLoading ? (
        <LoadingState rows={3} height={56} label={tr('Đang đọc dung lượng')} />
      ) : error ? (
        <ErrorState
          title={tr('Không đọc được dữ liệu trên máy')}
          description={errorText(error, tr('Vui lòng thử lại.'))}
          onRetry={() => void Promise.all([local.refetch(), saved.refetch()])}
        />
      ) : list.length === 0 ? (
        downloads.length === 0 && <EmptyState title={tr('Chưa có gì trên máy')} />
      ) : (
        <>
          <Txt variant="heading">
            {tr('Tệp gốc {0} · {1} tệp', formatSize(totalBytes(list)), list.length)}
          </Txt>
          {remove.error && (
            <InlineError>
              {errorText(remove.error, tr('Không xoá được, vui lòng thử lại.'))}
            </InlineError>
          )}
          <Card padded={false}>
            {list.map((f, i) => (
              <View key={f.documentId}>
                {i > 0 && <Divider />}
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Txt variant="smallStrong" numberOfLines={2}>
                      {f.filename}
                    </Txt>
                    <Txt variant="caption" tone="subtle">
                      {formatSize(f.sizeBytes)}
                      {f.status === 'missing' ? ` · ${tr('Tệp không còn trên máy')}` : ''}
                    </Txt>
                  </View>
                  <Button
                    label={tr('Xoá')}
                    variant="ghost"
                    size="sm"
                    icon="trash"
                    accessibilityLabel={tr('Xoá bản gốc {0}', f.filename)}
                    loading={remove.isPending && remove.variables?.documentId === f.documentId}
                    onPress={() => void onDelete(f)}
                  />
                </View>
              </View>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { padding: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md },
});
