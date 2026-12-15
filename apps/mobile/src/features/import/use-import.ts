import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import type { ImportTextDocumentInput } from '@/contracts';
import { errorText } from '@/lib/api-client';
import { useOffline } from '@/features/offline/offline-provider';
import { saveSourceCopy } from '@/lib/source-files';
import { useImportText } from './import-api';
import { stripExt } from './strip-ext';
import { assertSize, kindOf, OFFICE_MIME } from './extract/limits';
import { extractOffice } from './extract/office';
import { dataUrlToCacheFile, extractImage, isOcrAvailable, recognizeImage } from './extract/ocr';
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
  | { phase: 'error'; message: string };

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
  uri: string;
}

function messageOf(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'Không đọc được tệp này.';
}

/** Khoá nhận tài liệu: id có sẵn, hoặc hàm tạo khoá (gọi một lần, lúc gửi) cho luồng tạo khoá từ tệp. */
export type ImportTarget = string | { create: (title: string) => Promise<string> };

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

  const reset = useCallback(() => {
    setState({ phase: 'idle' });
    setSource(null);
    setPages([]);
    setSkippedPages(0);
    setError(null);
  }, []);

  const { extract } = pdf;
  const extractPdf = useCallback(
    async (uri: string): Promise<Extracted> => {
      const raw = await extract(uri);
      const { textPages, needsOcr } = planPdfPages(
        raw.pages.map((p) => ({ page: p.page, text: p.text })),
      );
      const ocrOk = needsOcr.length > 0 && isOcrAvailable();
      const merged = [...textPages];
      if (ocrOk) {
        for (const n of needsOcr) {
          const url = raw.pages.find((p) => p.page === n)?.imageDataUrl;
          if (!url) continue;
          setState({ phase: 'extracting', label: `Nhận dạng trang ${n}/${raw.pageCount}` });
          const text = await recognizeImage(await dataUrlToCacheFile(url));
          merged.push({ page: n, text });
        }
      }
      setSkippedPages(ocrOk ? 0 : needsOcr.length);
      merged.sort((a, b) => (a.page ?? 0) - (b.page ?? 0));
      return { method: ocrOk ? 'OCR' : 'PDF_TEXT', pages: merged, pageCount: raw.pageCount };
    },
    [extract],
  );

  const start = useCallback(async () => {
    setError(null);
    setSkippedPages(0);
    setState({ phase: 'picking' });
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: PICKER_TYPES,
        copyToCacheDirectory: true,
      });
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
              : await extractPdf(asset.uri);
      if (!out.pages.some((p) => p.text.trim()))
        throw new Error('Không tìm thấy chữ trong tệp này.');
      setSource({ mime: asset.mimeType ?? MIME[kind], size: asset.size ?? 0, uri: asset.uri });
      setFilename(asset.name);
      setTitle(stripExt(asset.name));
      setMethod(out.method);
      setPages(out.pages);
      setState({ phase: 'review' });
    } catch (e) {
      setState({ phase: 'error', message: messageOf(e) });
    }
  }, [extractPdf]);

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
      if (sources) {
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
    element: pdf.element,
    start,
    send,
    cancel: reset,
  };
}
