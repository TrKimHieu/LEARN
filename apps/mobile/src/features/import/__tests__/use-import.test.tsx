import { useEffect } from 'react';
import { Platform } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { ApiClientError } from '@/lib/api-client';
import { useImport } from '../use-import';

const mockSend = jest.fn();
const mockPick = jest.fn();
const mockPdfExtract = jest.fn();
const mockPlain = jest.fn();
const mockImage = jest.fn();
const mockOcrAvailable = jest.fn();
const mockRecognize = jest.fn();
const mockLaunchCamera = jest.fn();
const mockLaunchLibrary = jest.fn();
const mockCamPerm = jest.fn();
const mockLibPerm = jest.fn();
const mockPending = jest.fn();
const mockRemoveCache = jest.fn();

jest.mock('../import-api', () => ({
  useImportText: () => ({ mutateAsync: (...a: unknown[]) => mockSend(...a) }),
}));
jest.mock('expo-document-picker', () => ({
  getDocumentAsync: (...a: unknown[]) => mockPick(...a),
}));
jest.mock('expo-image-picker', () => ({
  launchCameraAsync: (...a: unknown[]) => mockLaunchCamera(...a),
  launchImageLibraryAsync: (...a: unknown[]) => mockLaunchLibrary(...a),
  requestCameraPermissionsAsync: (...a: unknown[]) => mockCamPerm(...a),
  requestMediaLibraryPermissionsAsync: (...a: unknown[]) => mockLibPerm(...a),
  getPendingResultAsync: (...a: unknown[]) => mockPending(...a),
}));
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));
jest.mock('@/features/offline/offline-provider', () => ({ useOffline: () => ({ sources: null }) }));
jest.mock('@/lib/source-files', () => ({ saveSourceCopy: jest.fn() }));
jest.mock(
  '../extract/types',
  () => ({
    ImportError: class ImportError extends Error {
      code: string;
      constructor(code: string, message: string) {
        super(message);
        this.code = code;
      }
    },
  }),
  { virtual: true },
);
jest.mock(
  '../extract/limits',
  () => ({
    LIMITS: { maxBytes: 26214400, maxPages: 100, timeoutMs: 30000 },
    OFFICE_MIME: { docx: 'application/docx', pptx: 'application/pptx' },
    kindOf: (name: string) =>
      name.endsWith('.pdf')
        ? 'pdf'
        : name.endsWith('.png')
          ? 'image'
          : name.endsWith('.txt')
            ? 'text'
            : null,
    assertSize: (n: number) => {
      if (n > 26214400) {
        const { ImportError } = jest.requireMock('../extract/types');
        throw new ImportError('TOO_LARGE', 'Tệp quá lớn');
      }
    },
  }),
  { virtual: true },
);
jest.mock('../extract/office', () => ({ extractOffice: jest.fn() }), { virtual: true });
jest.mock('../extract/plain', () => ({ extractPlain: (...a: unknown[]) => mockPlain(...a) }), {
  virtual: true,
});
jest.mock(
  '../extract/ocr',
  () => ({
    extractImage: (...a: unknown[]) => mockImage(...a),
    isOcrAvailable: () => mockOcrAvailable(),
    recognizeImage: (...a: unknown[]) => mockRecognize(...a),
    dataUrlToCacheFile: async (u: string) => `file:///cache/${u}`,
    removeCacheFile: (...a: unknown[]) => mockRemoveCache(...a),
  }),
  { virtual: true },
);
jest.mock(
  '../extract/pdf-bridge',
  () => ({
    planPdfPages: (pages: { page: number; text: string }[]) => ({
      textPages: pages
        .filter((p) => p.text.length >= 20)
        .map((p) => ({ page: p.page, text: p.text })),
      needsOcr: pages.filter((p) => p.text.length < 20).map((p) => p.page),
    }),
  }),
  { virtual: true },
);
jest.mock(
  '../extract/pdf-extractor',
  () => ({
    usePdfExtractor: () => ({ element: null, extract: (...a: unknown[]) => mockPdfExtract(...a) }),
  }),
  { virtual: true },
);

let api: ReturnType<typeof useImport>;
let tree: ReactTestRenderer;
function Probe({ multiple = false }: { multiple?: boolean }) {
  const value = useImport('c1', { multiple });
  useEffect(() => {
    api = value;
  });
  return null;
}
beforeEach(() => {
  jest.clearAllMocks();
  mockOcrAvailable.mockReturnValue(true);
  mockSend.mockResolvedValue([]);
  mockCamPerm.mockResolvedValue({ granted: true });
  mockLibPerm.mockResolvedValue({ granted: true });
  mockPending.mockResolvedValue(null);
  act(() => {
    tree = create(<Probe />);
  });
});
afterEach(() => act(() => tree.unmount()));

const pick = (name: string, size = 100) =>
  mockPick.mockResolvedValue({
    canceled: false,
    assets: [{ name, uri: `file:///${name}`, size, mimeType: null }],
  });
const LONG = 'a'.repeat(30);

it('text: idle -> review -> sending -> done with the extracted text', async () => {
  pick('a.txt');
  mockPlain.mockResolvedValue({
    method: 'TEXT',
    pageCount: null,
    pages: [{ page: null, text: 'cũ' }],
  });
  expect(api.state.phase).toBe('idle');
  await act(async () => {
    await api.start();
  });
  expect(api.state.phase).toBe('review');
  await act(async () => {
    await api.send();
  });
  expect(mockSend).toHaveBeenCalledWith({
    courseId: 'c1',
    input: {
      filename: 'a.txt',
      sourceMimeType: 'text/plain',
      sourceSizeBytes: 100,
      method: 'TEXT',
      pages: [{ page: null, text: 'cũ' }],
    },
  });
  expect(api.state.phase).toBe('done');
});

it('cancel picker stays idle', async () => {
  mockPick.mockResolvedValue({ canceled: true, assets: null });
  await act(async () => {
    await api.start();
  });
  expect(api.state.phase).toBe('idle');
});

it('pdf: TOO_MANY_PAGES stops at error and sends nothing', async () => {
  pick('a.pdf');
  const { ImportError } = jest.requireMock('../extract/types');
  mockPdfExtract.mockRejectedValue(new ImportError('TOO_MANY_PAGES', 'Tối đa 100 trang'));
  await act(async () => {
    await api.start();
  });
  expect(api.state).toMatchObject({ phase: 'error', message: 'Tối đa 100 trang' });
  expect(mockSend).not.toHaveBeenCalled();
});

it('oversize file errors before extraction', async () => {
  pick('a.txt', 30_000_000);
  await act(async () => {
    await api.start();
  });
  expect(api.state.phase).toBe('error');
  expect(mockPlain).not.toHaveBeenCalled();
});

it('pdf: OCRs blank pages and merges in order', async () => {
  pick('a.pdf');
  mockPdfExtract.mockResolvedValue({
    pageCount: 2,
    pages: [
      { page: 1, text: '', imageDataUrl: 'img1' },
      { page: 2, text: LONG },
    ],
  });
  mockRecognize.mockResolvedValue('chữ quét');
  await act(async () => {
    await api.start();
  });
  expect(api.state.phase).toBe('review');
  expect(api.pages).toEqual([
    { page: 1, text: 'chữ quét' },
    { page: 2, text: LONG },
  ]);
  await act(async () => {
    await api.send();
  });
  expect(mockSend.mock.calls[0]![0].input).toMatchObject({
    method: 'OCR',
    sourceMimeType: 'application/pdf',
  });
});

it('pdf without OCR module keeps text pages and reports skipped', async () => {
  pick('a.pdf');
  mockOcrAvailable.mockReturnValue(false);
  mockPdfExtract.mockResolvedValue({
    pageCount: 2,
    pages: [
      { page: 1, text: '', imageDataUrl: 'img1' },
      { page: 2, text: LONG },
    ],
  });
  await act(async () => {
    await api.start();
  });
  expect(api.state.phase).toBe('review');
  expect(api.skippedPages).toBe(1);
  expect(mockRecognize).not.toHaveBeenCalled();
  expect(api.pages).toEqual([{ page: 2, text: LONG }]);
});

it('send failure returns to review with error, cancel resets', async () => {
  pick('a.txt');
  mockPlain.mockResolvedValue({
    method: 'TEXT',
    pageCount: null,
    pages: [{ page: null, text: 'x' }],
  });
  mockSend.mockRejectedValue(new Error('Khoá đã có tài liệu này.'));
  await act(async () => {
    await api.start();
  });
  await act(async () => {
    await api.send();
  });
  expect(api.state.phase).toBe('review');
  expect(api.error).toBe('Khoá đã có tài liệu này.');
  act(() => api.cancel());
  expect(api.state.phase).toBe('idle');
});

const img = (name: string, fileSize = 100, mimeType = 'image/jpeg') => ({
  uri: `file:///${name}`,
  mimeType,
  fileSize,
});
const MB = 1024 * 1024;

describe('camera', () => {
  it('permission denied shows error and never opens the camera', async () => {
    mockCamPerm.mockResolvedValue({ granted: false });
    await act(async () => {
      await api.startCamera();
    });
    expect(api.state).toMatchObject({ phase: 'error' });
    expect(String((api.state as any).message)).toMatch(/quyền Camera/i);
    expect(mockLaunchCamera).not.toHaveBeenCalled();
  });

  it('PERM-02: bị chặn vĩnh viễn (canAskAgain=false) thì đòi mở Cài đặt; còn hỏi lại được thì không', async () => {
    mockCamPerm.mockResolvedValue({ granted: false, canAskAgain: false });
    await act(async () => {
      await api.startCamera();
    });
    expect(api.state).toMatchObject({ phase: 'error', needsSettings: true });

    mockCamPerm.mockResolvedValue({ granted: false, canAskAgain: true });
    await act(async () => {
      await api.startCamera();
    });
    expect(api.state).toMatchObject({ phase: 'error', needsSettings: false });
  });

  it('photo is OCRed into one page and sent with its own size', async () => {
    mockLaunchCamera.mockResolvedValue({ canceled: false, assets: [img('p.jpg', 2 * MB)] });
    mockRecognize.mockResolvedValue('Xin chào');
    await act(async () => {
      await api.startCamera();
    });
    expect(api.state.phase).toBe('review');
    expect(api.method).toBe('OCR');
    expect(api.pages).toEqual([{ page: 1, text: 'Xin chào' }]);
    expect(api.filename).toMatch(/^Anh-OCR-\d{4}-\d{2}-\d{2}\.jpg$/);
    await act(async () => {
      await api.send();
    });
    expect(mockSend.mock.calls[0]![0].input).toMatchObject({
      method: 'OCR',
      sourceMimeType: 'image/jpeg',
      sourceSizeBytes: 2 * MB,
    });
  });

  it('tên khoá gợi ý lấy từ dòng chữ đầu tiên của ảnh', async () => {
    mockLaunchCamera.mockResolvedValue({ canceled: false, assets: [img('p.jpg', MB)] });
    mockRecognize.mockResolvedValue('\n  Bài 3: Mô hình   OSI\nTầng vật lý');
    await act(async () => {
      await api.startCamera();
    });
    expect(api.title).toBe('Bài 3: Mô hình OSI');
  });

  it('cancelled camera returns to idle without OCR', async () => {
    mockLaunchCamera.mockResolvedValue({ canceled: true, assets: null });
    await act(async () => {
      await api.startCamera();
    });
    expect(api.state.phase).toBe('idle');
    expect(mockRecognize).not.toHaveBeenCalled();
  });

  it('photo without text shows an error', async () => {
    mockLaunchCamera.mockResolvedValue({ canceled: false, assets: [img('p.jpg')] });
    mockRecognize.mockResolvedValue('   ');
    await act(async () => {
      await api.startCamera();
    });
    expect(api.state).toMatchObject({
      phase: 'error',
      message: 'Không tìm thấy chữ trong ảnh này.',
    });
  });

  it('without the OCR module (Expo Go) explains and does not recognize', async () => {
    mockOcrAvailable.mockReturnValue(false);
    mockLaunchCamera.mockResolvedValue({ canceled: false, assets: [img('p.jpg')] });
    await act(async () => {
      await api.startCamera();
    });
    expect(String((api.state as any).message)).toMatch(/bản cài đặt đầy đủ/);
    expect(mockRecognize).not.toHaveBeenCalled();
  });

  it('OCR failure surfaces the message and sends nothing', async () => {
    mockLaunchCamera.mockResolvedValue({ canceled: false, assets: [img('p.jpg')] });
    mockRecognize.mockRejectedValue(new Error('Không nhận dạng được'));
    await act(async () => {
      await api.startCamera();
    });
    expect(api.state).toMatchObject({ phase: 'error', message: 'Không nhận dạng được' });
    expect(mockSend).not.toHaveBeenCalled();
  });
});

describe('library', () => {
  it('permission denied shows error and never opens the library', async () => {
    mockLibPerm.mockResolvedValue({ granted: false });
    await act(async () => {
      await api.startLibrary();
    });
    expect(String((api.state as any).message)).toMatch(/quyền Thư viện ảnh/i);
    expect(mockLaunchLibrary).not.toHaveBeenCalled();
  });

  it('PERM-02: thư viện ảnh bị chặn vĩnh viễn thì đòi mở Cài đặt', async () => {
    mockLibPerm.mockResolvedValue({ granted: false, canAskAgain: false });
    await act(async () => {
      await api.startLibrary();
    });
    expect(api.state).toMatchObject({ phase: 'error', needsSettings: true });
  });

  it('cancelled picker returns to idle', async () => {
    mockLaunchLibrary.mockResolvedValue({ canceled: true, assets: null });
    await act(async () => {
      await api.startLibrary();
    });
    expect(api.state.phase).toBe('idle');
  });

  it('asks the picker for at most MAX_IMAGES, in selection order', async () => {
    mockLaunchLibrary.mockResolvedValue({ canceled: true, assets: null });
    await act(async () => {
      await api.startLibrary();
    });
    expect(mockLaunchLibrary).toHaveBeenCalledWith(
      expect.objectContaining({
        allowsMultipleSelection: true,
        orderedSelection: true,
        selectionLimit: 100,
      }),
    );
  });

  it('OCR multiple images into pages', async () => {
    mockLaunchLibrary.mockResolvedValue({
      canceled: false,
      assets: [img('a.jpg', 100), img('b.jpg', 120)],
    });
    mockRecognize.mockResolvedValueOnce('Trang 1').mockResolvedValueOnce('Trang 2');
    await act(async () => {
      await api.startLibrary();
    });
    expect(api.state.phase).toBe('review');
    expect(api.pages).toEqual([
      { page: 1, text: 'Trang 1' },
      { page: 2, text: 'Trang 2' },
    ]);
    expect(api.method).toBe('OCR');
    expect(api.filename).toMatch(/-1\.jpg$/);
  });

  it('checks each image on its own: several large photos are fine', async () => {
    const assets = [img('a.jpg', 10 * MB), img('b.jpg', 10 * MB), img('c.jpg', 10 * MB)];
    mockLaunchLibrary.mockResolvedValue({ canceled: false, assets });
    mockRecognize.mockResolvedValue('chữ');
    await act(async () => {
      await api.startLibrary();
    });
    expect(api.state.phase).toBe('review');
    expect(mockRecognize).toHaveBeenCalledTimes(3);
  });

  it('sends the size of the kept (first) image, which fits the server limit', async () => {
    const assets = [img('a.jpg', 10 * MB), img('b.jpg', 10 * MB), img('c.jpg', 10 * MB)];
    mockLaunchLibrary.mockResolvedValue({ canceled: false, assets });
    mockRecognize.mockResolvedValue('chữ');
    await act(async () => {
      await api.startLibrary();
    });
    await act(async () => {
      await api.send();
    });
    const sent = mockSend.mock.calls[0]![0].input;
    expect(sent.sourceSizeBytes).toBe(10 * MB);
    expect(sent.sourceSizeBytes).toBeLessThanOrEqual(26214400);
    expect(sent.pages).toHaveLength(3);
  });

  it('an oversize image errors before any OCR', async () => {
    mockLaunchLibrary.mockResolvedValue({
      canceled: false,
      assets: [img('a.jpg', 1 * MB), img('big.jpg', 30 * MB)],
    });
    await act(async () => {
      await api.startLibrary();
    });
    expect(api.state).toMatchObject({ phase: 'error', message: 'Tệp quá lớn' });
    expect(mockRecognize).not.toHaveBeenCalled();
  });

  it('too many images errors before any OCR', async () => {
    const assets = Array.from({ length: 101 }, (_, i) => img(`${i}.jpg`));
    mockLaunchLibrary.mockResolvedValue({ canceled: false, assets });
    await act(async () => {
      await api.startLibrary();
    });
    expect(api.state).toMatchObject({ phase: 'error', message: 'Chọn tối đa 100 ảnh mỗi lần.' });
    expect(mockRecognize).not.toHaveBeenCalled();
  });

  it('all images blank shows an error', async () => {
    mockLaunchLibrary.mockResolvedValue({ canceled: false, assets: [img('a.jpg'), img('b.jpg')] });
    mockRecognize.mockResolvedValue('');
    await act(async () => {
      await api.startLibrary();
    });
    expect(api.state).toMatchObject({
      phase: 'error',
      message: 'Không tìm thấy chữ trong các ảnh đã chọn.',
    });
  });

  it('keeps pages with text and drops blank ones', async () => {
    mockLaunchLibrary.mockResolvedValue({
      canceled: false,
      assets: [img('a.jpg'), img('b.jpg'), img('c.jpg')],
    });
    mockRecognize
      .mockResolvedValueOnce('một')
      .mockResolvedValueOnce('  ')
      .mockResolvedValueOnce('ba');
    await act(async () => {
      await api.startLibrary();
    });
    expect(api.pages).toEqual([
      { page: 1, text: 'một' },
      { page: 3, text: 'ba' },
    ]);
  });

  it('without the OCR module (Expo Go) explains and does not recognize', async () => {
    mockOcrAvailable.mockReturnValue(false);
    mockLaunchLibrary.mockResolvedValue({ canceled: false, assets: [img('a.jpg')] });
    await act(async () => {
      await api.startLibrary();
    });
    expect(String((api.state as any).message)).toMatch(/bản cài đặt đầy đủ/);
    expect(mockRecognize).not.toHaveBeenCalled();
  });
});

describe('cancel while recognizing', () => {
  it('stops the batch, ignores the late result and stays idle', async () => {
    mockLaunchLibrary.mockResolvedValue({
      canceled: false,
      assets: [img('a.jpg'), img('b.jpg'), img('c.jpg')],
    });
    let release!: (v: string) => void;
    mockRecognize.mockImplementationOnce(
      () =>
        new Promise<string>((r) => {
          release = r;
        }),
    );
    let running!: Promise<void>;
    await act(async () => {
      running = api.startLibrary();
    });
    expect(api.state).toMatchObject({ phase: 'extracting', label: 'Đang nhận dạng ảnh 1/3' });
    act(() => api.cancel());
    expect(api.state.phase).toBe('idle');
    await act(async () => {
      release('trễ');
      await running;
    });
    expect(api.state.phase).toBe('idle');
    expect(api.pages).toEqual([]);
    expect(mockRecognize).toHaveBeenCalledTimes(1);
  });

  it('a new pick after cancel is not affected by the old one', async () => {
    mockLaunchLibrary.mockResolvedValue({ canceled: false, assets: [img('a.jpg'), img('b.jpg')] });
    let release!: (v: string) => void;
    mockRecognize.mockImplementationOnce(
      () =>
        new Promise<string>((r) => {
          release = r;
        }),
    );
    let first!: Promise<void>;
    await act(async () => {
      first = api.startLibrary();
    });
    act(() => api.cancel());
    mockRecognize.mockResolvedValue('mới');
    await act(async () => {
      await api.startLibrary();
    });
    expect(api.state.phase).toBe('review');
    await act(async () => {
      release('cũ');
      await first;
    });
    expect(api.state.phase).toBe('review');
    expect(api.pages.every((p) => p.text === 'mới')).toBe(true);
  });
});

describe('pdf OCR temp files', () => {
  const scanned = {
    pageCount: 2,
    pages: [
      { page: 1, text: '', imageDataUrl: 'one' },
      { page: 2, text: '', imageDataUrl: 'two' },
    ],
  };

  it('removes every temp image after recognizing', async () => {
    pick('a.pdf');
    mockPdfExtract.mockResolvedValue(scanned);
    mockRecognize.mockResolvedValue('chữ');
    await act(async () => {
      await api.start();
    });
    expect(mockRemoveCache.mock.calls.map((c) => c[0])).toEqual([
      'file:///cache/one',
      'file:///cache/two',
    ]);
  });

  it('removes the temp image even when recognition fails', async () => {
    pick('a.pdf');
    mockPdfExtract.mockResolvedValue(scanned);
    mockRecognize.mockRejectedValue(new Error('hỏng'));
    await act(async () => {
      await api.start();
    });
    expect(api.state).toMatchObject({ phase: 'error', message: 'hỏng' });
    expect(mockRemoveCache).toHaveBeenCalledWith('file:///cache/one');
  });

  it('stops OCR of remaining pages after cancel', async () => {
    pick('a.pdf');
    mockPdfExtract.mockResolvedValue(scanned);
    let release!: (v: string) => void;
    mockRecognize.mockImplementationOnce(
      () =>
        new Promise<string>((r) => {
          release = r;
        }),
    );
    let running!: Promise<void>;
    await act(async () => {
      running = api.start();
    });
    act(() => api.cancel());
    await act(async () => {
      release('x');
      await running;
    });
    expect(mockRecognize).toHaveBeenCalledTimes(1);
    expect(mockRemoveCache).toHaveBeenCalledTimes(1);
    expect(api.state.phase).toBe('idle');
  });
});

describe('Android pending picker result', () => {
  let osSpy: { restore(): void } | null = null;
  afterEach(() => {
    osSpy?.restore();
    osSpy = null;
  });

  const remount = async (os: 'android' | 'ios') => {
    act(() => tree.unmount());
    osSpy = jest.replaceProperty(Platform, 'OS', os);
    await act(async () => {
      tree = create(<Probe />);
    });
  };

  it('recovers photos picked before the activity was killed', async () => {
    mockPending.mockResolvedValue({ canceled: false, assets: [img('lost.jpg', 5000)] });
    mockRecognize.mockResolvedValue('khôi phục');
    await remount('android');
    expect(api.state.phase).toBe('review');
    expect(api.pages).toEqual([{ page: 1, text: 'khôi phục' }]);
  });

  it('does nothing when there is no pending result, it was cancelled, or it is an error', async () => {
    for (const value of [
      null,
      { canceled: true, assets: null },
      { code: 'ERR', message: 'x', exception: 'y' },
    ]) {
      mockPending.mockResolvedValue(value);
      await remount('android');
      expect(api.state.phase).toBe('idle');
      osSpy?.restore();
    }
    expect(mockRecognize).not.toHaveBeenCalled();
  });

  it('is not queried on iOS', async () => {
    await remount('ios');
    expect(mockPending).not.toHaveBeenCalled();
  });

  it('reports a recovery failure instead of staying silent', async () => {
    mockPending.mockResolvedValue({ canceled: false, assets: [img('lost.jpg')] });
    mockRecognize.mockResolvedValue(' ');
    await remount('android');
    expect(api.state).toMatchObject({
      phase: 'error',
      message: 'Không tìm thấy chữ trong ảnh này.',
    });
  });
});

describe('khoá tạo muộn (G7 tạo khoá từ tệp)', () => {
  let lazy: ReturnType<typeof useImport>;
  let t2: ReactTestRenderer;
  const mockCreate = jest.fn();
  const mockRename = jest.fn();
  function LazyProbe() {
    const value = useImport({
      create: (title: string) => mockCreate(title),
      rename: (id: string, title: string) => mockRename(id, title),
    });
    useEffect(() => {
      lazy = value;
    });
    return null;
  }
  beforeEach(() => {
    act(() => {
      t2 = create(<LazyProbe />);
    });
  });
  afterEach(() => act(() => t2.unmount()));

  it('tên khoá tự điền bỏ đuôi; gửi lỗi rồi gửi lại chỉ tạo khoá một lần', async () => {
    pick('tạo-hoc.txt');
    mockPlain.mockResolvedValue({
      method: 'TEXT',
      pageCount: null,
      pages: [{ page: null, text: 'x' }],
    });
    mockCreate.mockResolvedValue('new1');
    await act(async () => {
      await lazy.start();
    });
    expect(lazy.title).toBe('tạo-hoc');
    mockSend.mockRejectedValueOnce(new Error('mạng'));
    await act(async () => {
      await lazy.send();
    });
    expect(lazy.state.phase).toBe('review');
    await act(async () => {
      await lazy.send();
    });
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockCreate).toHaveBeenCalledWith('tạo-hoc');
    expect(mockSend.mock.calls.map((c) => c[0].courseId)).toEqual(['new1', 'new1']);
    expect(lazy.courseId).toBe('new1');
    expect(lazy.state.phase).toBe('done');
  });

  const ready = async () => {
    pick('tạo-hoc.txt');
    mockPlain.mockResolvedValue({
      method: 'TEXT',
      pageCount: null,
      pages: [{ page: null, text: 'x' }],
    });
    mockCreate.mockResolvedValue('new1');
    await act(async () => {
      await lazy.start();
    });
  };
  const send = () =>
    act(async () => {
      await lazy.send();
    });

  it('gửi lỗi, đổi tên khoá rồi gửi lại: khoá mang tên mới', async () => {
    await ready();
    mockSend.mockRejectedValueOnce(new Error('mạng'));
    await send();
    expect(mockRename).not.toHaveBeenCalled();
    act(() => lazy.setTitle('Sinh học 12'));
    await send();
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockRename).toHaveBeenCalledWith('new1', 'Sinh học 12');
    expect(lazy.state.phase).toBe('done');
  });

  it('mất mạng lúc gửi mà máy chủ đã nhận: gửi lại bị báo trùng thì coi như xong', async () => {
    await ready();
    mockSend
      .mockRejectedValueOnce(new ApiClientError(0, 'NETWORK', 'Mất mạng'))
      .mockRejectedValueOnce(new ApiClientError(409, 'CONFLICT', 'Đã tồn tại'));
    await send();
    expect(lazy.state.phase).toBe('review');
    await send();
    expect(lazy.state.phase).toBe('done');
  });

  it('trùng ngay lần gửi đầu thì vẫn báo lỗi', async () => {
    await ready();
    mockSend.mockRejectedValueOnce(new ApiClientError(409, 'CONFLICT', 'Đã tồn tại'));
    await send();
    expect(lazy.state.phase).toBe('review');
    expect(lazy.error).toBe('Đã tồn tại');
  });

  it('bấm gửi hai lần liền: chỉ tạo một khoá, gửi một lần', async () => {
    pick('a.txt');
    mockPlain.mockResolvedValue({
      method: 'TEXT',
      pageCount: null,
      pages: [{ page: null, text: 'x' }],
    });
    let resolveCreate!: (id: string) => void;
    mockCreate.mockReturnValue(new Promise<string>((r) => (resolveCreate = r)));
    await act(async () => {
      await lazy.start();
    });
    const send = lazy.send;
    let p1!: Promise<void>, p2!: Promise<void>;
    act(() => {
      p1 = send();
      p2 = send();
    });
    await act(async () => {
      resolveCreate('new1');
      await Promise.all([p1, p2]);
    });
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockSend).toHaveBeenCalledTimes(1);
  });

  it('tạo khoá lỗi: quay về review, có lỗi, không gửi tài liệu', async () => {
    pick('a.txt');
    mockPlain.mockResolvedValue({
      method: 'TEXT',
      pageCount: null,
      pages: [{ page: null, text: 'x' }],
    });
    mockCreate.mockRejectedValue(new Error('hết lượt'));
    await act(async () => {
      await lazy.start();
    });
    await act(async () => {
      await lazy.send();
    });
    expect(lazy.state.phase).toBe('review');
    expect(lazy.error).not.toBeNull();
    expect(mockSend).not.toHaveBeenCalled();
  });

  it('tên khoá rỗng thì không cho gửi', async () => {
    pick('a.txt');
    mockPlain.mockResolvedValue({
      method: 'TEXT',
      pageCount: null,
      pages: [{ page: null, text: 'x' }],
    });
    await act(async () => {
      await lazy.start();
    });
    act(() => lazy.setTitle('  '));
    expect(lazy.canSend).toBe(false);
  });
});

it('chọn nhiều tệp: mỗi tệp một mục, tệp không có chữ thì báo tên và bỏ qua', async () => {
  act(() => tree.update(<Probe multiple />));
  mockPick.mockResolvedValue({
    canceled: false,
    assets: ['a.txt', 'trống.txt', 'b.txt'].map((name) => ({
      name,
      uri: `file:///${name}`,
      size: 9,
    })),
  });
  mockPlain.mockImplementation(async (uri: string) => ({
    method: 'TEXT',
    pageCount: null,
    pages: [{ page: null, text: uri.includes('trống') ? ' ' : `chữ ${uri.at(-5)}` }],
  }));
  await act(async () => void (await api.start()));
  expect(mockPick).toHaveBeenCalledWith(expect.objectContaining({ multiple: true }));
  expect(api.state.phase).toBe('review');
  expect(api.files).toEqual([
    { name: 'a.txt', text: 'chữ a' },
    { name: 'b.txt', text: 'chữ b' },
  ]);
  expect(api.error).toContain('trống.txt');
});
