import { File } from 'expo-file-system';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from '@/lib/insets';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { OncePopup } from '@/components/once-popup';
import {
  Button,
  EmptyState,
  ErrorState,
  InlineError,
  LoadingState,
  Screen,
  Txt,
} from '@/components/ui';
import { useLocalSources, useReattachSource } from '@/features/documents/source-files-api';
import {
  PDFJS_LIB_SOURCE,
  PDFJS_WORKER_SOURCE,
} from '@/features/import/extract/pdfjs-source.generated';
import { SourceCard } from '@/features/learning/components/lesson-sources';
import { useLessonSources } from '@/features/learning/learning-api';
import { buildPdfViewerHtml } from '@/features/learning/pdf-viewer-html';
import { searchableQuote, viewerMode } from '@/features/learning/source-viewer-logic';
import { errorText } from '@/lib/api-client';
import { contentWidth, useLayout } from '@/theme/layout';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

const CHUNK_CHARS = 512 * 1024;

/**
 * Tài liệu gốc ở đúng chỗ trích (`[n]` trong bài học). Tệp gốc chỉ nằm trên máy đã nhập: PDF mở bằng
 * pdf.js, nhảy trang và tô sáng đoạn trích; ảnh hiện nguyên; còn lại (hoặc không có tệp) chỉ hiện đoạn trích.
 */
export default function SourceViewerScreen() {
  const { courseId, lessonId, chunkId } = useLocalSearchParams<{
    courseId: string;
    lessonId: string;
    chunkId: string;
  }>();
  const sources = useLessonSources(courseId, lessonId, true);
  const local = useLocalSources();
  const reattach = useReattachSource();
  const source = sources.data?.sources.find((s) => s.chunkId === chunkId);
  const rec = local.data?.find((r) => r.documentId === source?.documentId) ?? null;
  const mode = viewerMode(
    rec && { mime: rec.mime, present: rec.status === 'present' },
    Platform.OS,
  );

  if (sources.isLoading || local.isLoading)
    return (
      <Screen>
        <LoadingState rows={2} height={90} label={tr('Đang mở tài liệu nguồn')} />
      </Screen>
    );
  if (!sources.data)
    return (
      <Screen>
        <ErrorState
          title={tr('Không tải được tài liệu nguồn')}
          description={errorText(sources.error, tr('Vui lòng thử lại.'))}
          onRetry={() => void sources.refetch()}
        />
      </Screen>
    );
  if (!source)
    return (
      <Frame>
        <Screen>
          <EmptyState
            title={tr('Không còn đoạn nguồn này')}
            description={tr('Tài liệu gốc có thể đã bị xoá khỏi khoá học.')}
          />
        </Screen>
      </Frame>
    );

  if (mode === 'pdf' && rec)
    return (
      <PdfView
        uri={rec.uri}
        page={source.pageFrom}
        pageTo={source.pageTo}
        quote={searchableQuote(source.excerpt)}
        fallback={<SourceCard source={source} />}
      />
    );
  if (mode === 'image' && rec)
    return (
      <Frame>
        <Image
          source={{ uri: rec.uri }}
          style={{ flex: 1 }}
          resizeMode="contain"
          accessibilityLabel={source.filename}
        />
      </Frame>
    );

  return (
    <Frame>
      <Screen width="reading">
        <SourceCard source={source} />
        {rec?.status === 'missing' && (
          <>
            <OncePopup
              id="source-missing"
              icon="file"
              title={tr('Tệp gốc không còn trên máy')}
              message={tr('Chọn lại đúng tệp đã nhập để mở tài liệu tại chỗ trích.')}
            />
            {reattach.isError && (
              <InlineError>{errorText(reattach.error, tr('Không gắn lại được tệp.'))}</InlineError>
            )}
            <Button
              label={tr('Gắn lại tệp')}
              variant="secondary"
              loading={reattach.isPending}
              onPress={() => reattach.mutate(rec)}
            />
          </>
        )}
        {!rec && (
          <OncePopup
            id="source-excerpt-only"
            icon="file"
            title={tr('Chỉ xem được đoạn trích')}
            message={tr(
              'Tệp gốc chỉ có trên máy đã nhập tài liệu. Mở bài học trên máy đó để xem cả tệp.',
            )}
          />
        )}
      </Screen>
    </Frame>
  );
}

/** Nút quay lại luôn ở dưới cùng, không trôi theo nội dung. */
function Frame({ children }: { children: React.ReactNode }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  return (
    <View style={{ flex: 1, backgroundColor: p.app }}>
      {children}
      <View
        style={[
          styles.footer,
          {
            backgroundColor: p.panel,
            borderColor: p.line,
            paddingBottom: insets.bottom + space.sm,
            paddingLeft: insets.left + layout.gutter,
            paddingRight: insets.right + layout.gutter,
          },
        ]}
      >
        <Button
          label={tr('Quay lại bài học')}
          fullWidth
          onPress={() => router.back()}
          style={{ maxWidth: contentWidth.reading }}
        />
      </View>
    </View>
  );
}

function PdfView({
  uri,
  page,
  pageTo,
  quote,
  fallback,
}: {
  uri: string;
  page: number | null;
  pageTo: number | null;
  quote: string;
  /** Đoạn trích, hiện khi tệp hỏng. */
  fallback: React.ReactNode;
}) {
  const p = usePalette();
  const web = useRef<React.ComponentRef<typeof WebView>>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'notFound' | 'error'>('loading');
  const html = useMemo(
    () =>
      buildPdfViewerHtml({
        libSource: PDFJS_LIB_SOURCE,
        workerSource: PDFJS_WORKER_SOURCE,
        page,
        pageTo,
        quote,
        highlight: 'rgba(255, 213, 0, 0.45)',
        background: p.app,
      }),
    [page, pageTo, quote, p.app],
  );
  const chunks = useRef<string[] | null>(null);
  const loaded = useRef(false);
  const send = useCallback(() => {
    if (!loaded.current || !chunks.current || !web.current) return;
    for (const c of chunks.current)
      web.current.injectJavaScript(`window.__chunk(${JSON.stringify(c)});true;`);
    chunks.current = [];
    web.current.injectJavaScript('window.__run();true;');
  }, []);
  useEffect(() => {
    new File(uri)
      .base64()
      .then((b64) => {
        const out: string[] = [];
        for (let i = 0; i < b64.length; i += CHUNK_CHARS) out.push(b64.slice(i, i + CHUNK_CHARS));
        chunks.current = out;
        send();
      })
      .catch(() => setStatus('error'));
  }, [uri, send]);
  const onMessage = useCallback(
    (ev: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(ev.nativeEvent.data) as { type: string; found?: boolean };
        if (msg.type === 'ready') setStatus(msg.found || !quote ? 'ready' : 'notFound');
        if (msg.type === 'error') setStatus('error');
      } catch {
        // Tin nhắn lạ từ WebView: bỏ qua.
      }
    },
    [quote],
  );

  if (status === 'error')
    return (
      <Frame>
        <Screen width="reading">
          <InlineError>{tr('Không mở được tệp PDF trên máy.')}</InlineError>
          {fallback}
        </Screen>
      </Frame>
    );
  return (
    <Frame>
      {status === 'loading' && (
        <Txt variant="small" tone="subtle" style={styles.banner}>
          {tr('Đang mở tới trang {0}…', page ?? 1)}
        </Txt>
      )}
      {status === 'notFound' && (
        <OncePopup
          id="source-no-highlight"
          icon="file"
          title={tr('Không tô sáng được đoạn trích')}
          message={tr('Tài liệu đã mở đúng trang, nhưng không tìm thấy nguyên văn đoạn trích.')}
        />
      )}
      <WebView
        ref={web}
        originWhitelist={['*']}
        source={{ html }}
        onLoadEnd={() => {
          loaded.current = true;
          send();
        }}
        onMessage={onMessage}
        style={{ flex: 1, backgroundColor: p.app }}
      />
    </Frame>
  );
}

const styles = StyleSheet.create({
  footer: {
    alignItems: 'center',
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth * 2,
  },
  banner: { paddingHorizontal: space.md, paddingVertical: space.sm },
});
