import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { importTextLimits, type ImportTextDocumentInput } from '@/contracts';
import { errorText } from '@/lib/api-client';
import { useOffline } from '@/features/offline/offline-provider';
import { saveSourceCopy } from '@/lib/source-files';
import { readArticle, useImportText } from './import-api';
import { stripExt } from './strip-ext';
import { assertSize, kindOf, LIMITS, OFFICE_MIME } from './extract/limits';
import { extractOffice } from './extract/office';
import {
  dataUrlToCacheFile,
  extractImage,
  isOcrAvailable,
  recognizeImage,
  removeCacheFile,
} from './extract/ocr';
import { planPdfPages } from './extract/pdf-bridge';
import { usePdfExtractor } from './extract/pdf-extractor';
import { extractPlain } from './extract/plain';
import type { Extracted, ExtractedPage } from './extract/types';

export type ImportState =
  | { phase: 'idle' }
  | { phase: 'picking' }
  | { phase: 'extracting'; label: string }
  | { phase: 'review' }
  | { phase: 'sending' }
  | { phase: 'done' }
  /** `needsSettings`: quyền bị chặn vĩnh viễn, chỉ mở lại được trong Cài đặt hệ thống. */
  | { phase: 'error'; message: string; needsSettings?: boolean };

export const PICKER_TYPES = [
  'application/pdf',
  'image/*',
  'text/plain',
  'text/markdown',
  OFFICE_MIME.docx,
  OFFICE_MIME.pptx,
];

const MIME = {
  text: 'text/plain',
  pdf: 'application/pdf',
  image: 'image/jpeg',
  ...OFFICE_MIME,
} as const;

interface Source {
  mime: string;
  size: number;
  /** null: nhập từ link, không có tệp gốc trên máy. */
  uri: string | null;
}

/** Mỗi ảnh là một trang; server nhận tối đa `LIMITS.maxPages` trang mỗi tài liệu. */
export const MAX_IMAGES = LIMITS.maxPages;

const OCR_UNAVAILABLE_MESSAGE =
  'Nhận dạng chữ trong ảnh cần bản cài đặt đầy đủ của app, không chạy trong Expo Go.';

type PickedImage = Pick<ImagePicker.ImagePickerAsset, 'uri' | 'mimeType' | 'fileSize'>;

function messageOf(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'Không đọc được tệp này.';
}

/** Khoá nhận tài liệu: id có sẵn, hoặc hàm tạo khoá (gọi một lần, lúc gửi) cho luồng tạo khoá từ tệp. */
export type ImportTarget = string | { create: (title: string) => Promise<string> };

function imageName(index: number, total: number, ext: string): string {
  const stamp = new Date().toISOString().slice(0, 10);
  if (total === 1) return `Anh-OCR-${stamp}.${ext}`;
  return `Anh-OCR-${stamp}-${index + 1}.${ext}`;
}

function extFromMime(mime: string | null): string {
  const m = (mime ?? '').toLowerCase();
  if (m.includes('png')) return 'png';
  if (m.includes('heic') || m.includes('heif')) return 'heic';
  return 'jpg';
}

/** Luồng nhập: chọn tệp, trích chữ tại máy, xem/sửa, gửi văn bản. */
export function useImport(target: ImportTarget) {
  const importText = useImportText();
  const lazy = typeof target !== 'string';
  // Khoá đã tạo giữ lại: gửi lỗi rồi gửi lại không tạo khoá thứ hai.
  const createdRef = useRef<string | null>(null);
  // Chặn bấm gửi hai lần trước khi `sending` kịp render lại (tạo hai khoá, gửi hai lần).
  const sendingRef = useRef(false);
  const [courseId, setCourseId] = useState<string | null>(lazy ? null : target);
  const [title, setTitle] = useState('');
  const { sources } = useOffline();
  const qc = useQueryClient();
  const pdf = usePdfExtractor();
  const [state, setState] = useState<ImportState>({ phase: 'idle' });
  const [source, setSource] = useState<Source | null>(null);
  const [method, setMethod] = useState<Extracted['method']>('TEXT');
  const [filename, setFilename] = useState('');
  const [pages, setPages] = useState<ExtractedPage[]>([]);
  const [skippedPages, setSkippedPages] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Mỗi lần bắt đầu/huỷ tăng số lượt; việc đang chạy dở thấy lượt đã đổi thì dừng và không đụng state.
  const runRef = useRef(0);
  const invalidate = useCallback(() => {
    runRef.current += 1;
  }, []);
  useEffect(() => invalidate, [invalidate]);

  const reset = useCallback(() => {
    invalidate();
    setState({ phase: 'idle' });
    setSource(null);
    setPages([]);
    setSkippedPages(0);
    setError(null);
  }, [invalidate]);

  const { extract } = pdf;
  const extractPdf = useCallback(
    async (uri: string, run: number): Promise<Extracted> => {
      const raw = await extract(uri);
      const { textPages, needsOcr } = planPdfPages(
        raw.pages.map((p) => ({ page: p.page, text: p.text })),
      );
      const ocrOk = needsOcr.length > 0 && isOcrAvailable();
      const merged = [...textPages];
      if (ocrOk) {
        for (const n of needsOcr) {
          if (runRef.current !== run) break;
          const url = raw.pages.find((p) => p.page === n)?.imageDataUrl;
          if (!url) continue;
          setState({ phase: 'extracting', label: `Nhận dạng trang ${n}/${raw.pageCount}` });
          const file = await dataUrlToCacheFile(url);
          try {
            merged.push({ page: n, text: await recognizeImage(file) });
          } finally {
            removeCacheFile(file);
          }
        }
      }
      if (runRef.current === run) setSkippedPages(ocrOk ? 0 : needsOcr.length);
      merged.sort((a, b) => (a.page ?? 0) - (b.page ?? 0));
      return { method: ocrOk ? 'OCR' : 'PDF_TEXT', pages: merged, pageCount: raw.pageCount };
    },
    [extract],
  );

  /** Nhận dạng một hoặc nhiều ảnh (chụp, thư viện, hoặc kết quả Android khôi phục) rồi sang bước xem lại. */
  const runImages = useCallback(async (assets: PickedImage[], run: number) => {
    if (assets.length > MAX_IMAGES) throw new Error(`Chọn tối đa ${MAX_IMAGES} ảnh mỗi lần.`);
    if (!isOcrAvailable()) throw new Error(OCR_UNAVAILABLE_MESSAGE);
    // Kiểm từng ảnh trước khi nhận dạng; không cộng dồn vì server cũng chỉ ghi dung lượng một tệp.
    for (const a of assets) assertSize(a.fileSize ?? 0);
    const pagesOut: ExtractedPage[] = [];
    for (let i = 0; i < assets.length; i++) {
      const a = assets[i];
      if (!a) continue;
      if (runRef.current !== run) return;
      setState({ phase: 'extracting', label: `Đang nhận dạng ảnh ${i + 1}/${assets.length}` });
      const text = await recognizeImage(a.uri);
      if (runRef.current !== run) return;
      pagesOut.push({ page: i + 1, text: text.trim() });
    }
    const nonEmpty = pagesOut.filter((p) => p.text.trim());
    if (nonEmpty.length === 0) {
      throw new Error(
        assets.length > 1
          ? 'Không tìm thấy chữ trong các ảnh đã chọn.'
          : 'Không tìm thấy chữ trong ảnh này.',
      );
    }
    const first = assets[0];
    if (!first) throw new Error('Không đọc được ảnh đã chọn.');
    const mime = first.mimeType ?? 'image/jpeg';
    // Bản gốc lưu trên máy chỉ là ảnh đầu tiên (chỉ mục tệp gốc là một tệp cho mỗi tài liệu),
    // nên dung lượng gửi lên server cũng là của đúng ảnh đó.
    setSource({ mime, size: Math.max(1, first.fileSize ?? 0), uri: first.uri });
    const name = imageName(0, assets.length, extFromMime(mime));
    setFilename(name);
    setTitle(stripExt(name));
    setMethod('OCR');
    setPages(nonEmpty);
    setState({ phase: 'review' });
  }, []);

  const start = useCallback(async () => {
    const run = ++runRef.current;
    setError(null);
    setSkippedPages(0);
    setState({ phase: 'picking' });
    try {
      // Android: để picker trả content:// vì Expo Go chặn đọc bản sao trong cache của DocumentPicker
      // (expo/expo#54988). iOS vẫn copy vào cache để đọc lại được sau khi picker đóng.
      const res = await DocumentPicker.getDocumentAsync({
        type: PICKER_TYPES,
        copyToCacheDirectory: Platform.OS !== 'android',
      });
      if (runRef.current !== run) return;
      const asset = res.canceled ? null : res.assets?.[0];
      if (!asset) {
        setState({ phase: 'idle' });
        return;
      }
      const kind = kindOf(asset.name, asset.mimeType ?? null);
      if (!kind)
        throw new Error(
          'Chỉ nhập được PDF, Word (.docx), PowerPoint (.pptx), ảnh hoặc tệp văn bản.',
        );
      assertSize(asset.size ?? 0);
      setState({ phase: 'extracting', label: 'Đang đọc tệp' });
      const out =
        kind === 'text'
          ? await extractPlain(asset.uri)
          : kind === 'image'
            ? await extractImage(asset.uri)
            : kind === 'docx' || kind === 'pptx'
              ? await extractOffice(asset.uri, kind)
              : await extractPdf(asset.uri, run);
      if (runRef.current !== run) return;
      if (!out.pages.some((p) => p.text.trim()))
        throw new Error('Không tìm thấy chữ trong tệp này.');
      setSource({ mime: asset.mimeType ?? MIME[kind], size: asset.size ?? 0, uri: asset.uri });
      setFilename(asset.name);
      setTitle(stripExt(asset.name));
      setMethod(out.method);
      setPages(out.pages);
      setState({ phase: 'review' });
    } catch (e) {
      if (runRef.current !== run) return;
      setState({ phase: 'error', message: messageOf(e) });
    }
  }, [extractPdf]);

  const startCamera = useCallback(async () => {
    const run = ++runRef.current;
    setError(null);
    setSkippedPages(0);
    setState({ phase: 'picking' });
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (runRef.current !== run) return;
      if (!perm.granted) {
        setState({
          phase: 'error',
          message: 'Cần quyền Camera để chụp ảnh. Hãy cấp quyền trong Cài đặt.',
          needsSettings: perm.canAskAgain === false,
        });
        return;
      }
      const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
      if (runRef.current !== run) return;
      const asset = res.canceled ? null : res.assets?.[0];
      if (!asset) {
        setState({ phase: 'idle' });
        return;
      }
      await runImages([asset], run);
    } catch (e) {
      if (runRef.current !== run) return;
      setState({ phase: 'error', message: messageOf(e) });
    }
  }, [runImages]);

  const startLibrary = useCallback(async () => {
    const run = ++runRef.current;
    setError(null);
    setSkippedPages(0);
    setState({ phase: 'picking' });
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (runRef.current !== run) return;
      if (!perm.granted) {
        setState({
          phase: 'error',
          message: 'Cần quyền Thư viện ảnh để chọn ảnh. Hãy cấp quyền trong Cài đặt.',
          needsSettings: perm.canAskAgain === false,
        });
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: MAX_IMAGES,
        quality: 1,
        orderedSelection: true,
      });
      if (runRef.current !== run) return;
      const assets = res.canceled ? [] : (res.assets ?? []);
      if (assets.length === 0) {
        setState({ phase: 'idle' });
        return;
      }
      await runImages(assets, run);
    } catch (e) {
      if (runRef.current !== run) return;
      setState({ phase: 'error', message: messageOf(e) });
    }
  }, [runImages]);

  /** Đọc bài viết từ link (server tải và lấy nội dung chính) rồi sang bước xem lại như tệp. */
  const startUrl = useCallback(async (url: string) => {
    const run = ++runRef.current;
    setError(null);
    setSkippedPages(0);
    setState({ phase: 'extracting', label: 'Đang đọc bài viết' });
    try {
      const article = await readArticle(url.trim());
      if (runRef.current !== run) return;
      const size = importTextLimits.maxCharsPerPage;
      setSource({ mime: 'text/html', size: article.text.length, uri: null });
      setFilename(article.title.slice(0, 200));
      setTitle(article.title.slice(0, 200));
      setMethod('TEXT');
      setPages(
        Array.from({ length: Math.ceil(article.text.length / size) }, (_, i) => ({
          page: null,
          text: article.text.slice(i * size, (i + 1) * size),
        })),
      );
      setState({ phase: 'review' });
    } catch (e) {
      if (runRef.current !== run) return;
      setState({ phase: 'error', message: errorText(e, 'Không đọc được bài viết từ link này.') });
    }
  }, []);

  // Android có thể huỷ MainActivity khi mở camera/thư viện; lấy lại ảnh đã chọn khi màn hình mở lại.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let run = 0;
    void (async () => {
      try {
        const res = await ImagePicker.getPendingResultAsync();
        if (!res || !('canceled' in res) || res.canceled) return;
        const assets = res.assets ?? [];
        if (assets.length === 0) return;
        run = ++runRef.current;
        setError(null);
        setSkippedPages(0);
        setState({ phase: 'picking' });
        await runImages(assets, run);
      } catch (e) {
        if (run === 0 || runRef.current !== run) return;
        setState({ phase: 'error', message: messageOf(e) });
      }
    })();
  }, [runImages]);

  const setPageText = useCallback((i: number, text: string) => {
    setPages((cur) => cur.map((p, j) => (j === i ? { ...p, text } : p)));
  }, []);

  const canSend =
    state.phase === 'review' &&
    filename.trim().length > 0 &&
    (!lazy || title.trim().length > 0) &&
    pages.some((p) => p.text.trim());

  const send = useCallback(async () => {
    if (!canSend || !source || sendingRef.current) return;
    sendingRef.current = true;
    const input: ImportTextDocumentInput = {
      filename: filename.trim(),
      sourceMimeType: source.mime,
      sourceSizeBytes: Math.max(1, source.size),
      method,
      pages,
    };
    setError(null);
    setState({ phase: 'sending' });
    try {
      const id =
        typeof target === 'string'
          ? target
          : (createdRef.current ??= await target.create(title.trim()));
      setCourseId(id);
      const doc = await importText.mutateAsync({ courseId: id, input });
      if (sources && source.uri) {
        // Văn bản đã lên server; lỗi sao chép chỉ làm mất bản gốc trên máy, không hỏng tài liệu.
        await saveSourceCopy({
          store: sources.store,
          dbName: sources.dbName,
          pickedUri: source.uri,
          documentId: doc.id,
          courseId: id,
          filename: input.filename,
          mime: source.mime,
        }).catch(() => undefined);
        void qc.invalidateQueries({ queryKey: ['source-files'] });
      }
      setState({ phase: 'done' });
      sendingRef.current = false;
    } catch (e) {
      setError(errorText(e, 'Không gửi được. Thử lại.'));
      setState({ phase: 'review' });
      sendingRef.current = false;
    }
  }, [canSend, source, filename, method, pages, importText, sources, target, title, qc]);

  const chars = pages.reduce((n, p) => n + p.text.length, 0);

  return {
    state,
    filename,
    setFilename,
    title,
    setTitle,
    courseId,
    pages,
    setPageText,
    skippedPages,
    chars,
    canSend,
    error,
    method,
    element: pdf.element,
    start,
    startCamera,
    startLibrary,
    startUrl,
    send,
    cancel: reset,
  };
}
