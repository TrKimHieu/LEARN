import { Linking, ScrollView } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { isPinned } from '@/test/pinned';
import NewCourseScreen from '../course/new';

const mockDiscard = jest.fn();

const mockReplace = jest.fn();
const mockPatch = jest.fn();
const mockCreate = jest.fn();
let mockImp: Record<string, unknown>;
let mockTarget: unknown;
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/lib/use-unsaved', () => ({
  useUnsavedGuard: () => undefined,
  confirmDiscard: () => mockDiscard(),
}));
jest.mock('expo-router', () => ({
  router: { replace: (...a: unknown[]) => mockReplace(...a), back: () => mockBack() },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@/features/import/use-import', () => ({
  useImport: (t: unknown) => {
    mockTarget = t;
    return mockImp;
  },
}));
jest.mock('@/features/courses/courses-api', () => ({
  useCreateCourse: () => ({ mutateAsync: (...a: unknown[]) => mockCreate(...a) }),
}));
jest.mock('@/features/learning/path/path-api', () => ({
  usePatchPrefs: () => ({ mutate: (...a: unknown[]) => mockPatch(...a) }),
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));
jest.mock('@/components/mascot', () => ({ Mascot: () => null }));

const base = {
  element: null,
  filename: '',
  title: '',
  setTitle: jest.fn(),
  pages: [],
  skippedPages: 0,
  canSend: false,
  error: null,
  start: jest.fn(),
  startCamera: jest.fn(),
  startLibrary: jest.fn(),
  startUrl: jest.fn(),
  send: jest.fn(),
  cancel: jest.fn(),
  courseId: null,
};
const render = () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<NewCourseScreen />);
  });
  return r;
};

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
});

const sources = (r: ReactTestRenderer) =>
  r.root.findAll((n) => n.props.accessibilityLabel === 'Chụp ảnh' && n.props.onPress);
const press = (r: ReactTestRenderer, label: string) =>
  act(() =>
    r.root
      .find((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')
      .props.onPress(),
  );

it.each([
  ['Tệp hoặc Google Drive', 'start'],
  ['Thư viện ảnh', 'startLibrary'],
  ['Chụp ảnh', 'startCamera'],
] as const)('Chọn tệp mở bảng nguồn; %s đóng bảng rồi mới gọi %s', (label, fn) => {
  mockImp = { ...base, state: { phase: 'idle' } };
  const r = render();
  expect(sources(r)).toHaveLength(0);
  press(r, 'Chọn tệp');
  jest.useFakeTimers();
  press(r, label);
  expect(sources(r)).toHaveLength(0);
  // iOS không mở được bộ chọn tệp khi bảng còn đang trượt xuống.
  expect(base[fn]).not.toHaveBeenCalled();
  jest.runAllTimers();
  jest.useRealTimers();
  expect(base[fn]).toHaveBeenCalledTimes(1);
});

it('tạo khoá qua useCreateCourse khi gửi', async () => {
  mockImp = { ...base, state: { phase: 'idle' } };
  render();
  mockCreate.mockResolvedValue({ id: 'k9' });
  await expect(
    (mockTarget as { create: (t: string) => Promise<string> }).create('Sinh'),
  ).resolves.toBe('k9');
  expect(mockCreate).toHaveBeenCalledWith({ title: 'Sinh', language: 'vi' });
});

it('gửi xong: đặt khoá mới làm khoá đang học và về tab Học', () => {
  mockImp = { ...base, state: { phase: 'done' }, courseId: 'k9' };
  render();
  expect(mockPatch).toHaveBeenCalledWith({ activeCourseId: 'k9' });
  expect(mockReplace).toHaveBeenCalledWith('/');
});

describe('thêm tài liệu vào khoá có sẵn (?courseId=)', () => {
  beforeEach(() => {
    mockParams = { courseId: 'c1' };
  });

  it('nhập thẳng vào khoá đó và mở sẵn bảng chọn nguồn', () => {
    mockImp = { ...base, state: { phase: 'idle' } };
    const r = render();
    expect(mockTarget).toBe('c1');
    expect(base.start).not.toHaveBeenCalled();
    expect(sources(r).length).toBeGreaterThan(0);
  });

  it('không có ô Tên khoá', () => {
    mockImp = { ...base, state: { phase: 'review' }, filename: 'a.pdf' };
    const r = render();
    expect(r.root.findAll((n) => n.props.label === 'Tên khoá')).toHaveLength(0);
  });

  it('gửi xong thì quay lại, không đổi khoá đang học', () => {
    mockImp = { ...base, state: { phase: 'done' }, courseId: 'c1' };
    render();
    expect(mockBack).toHaveBeenCalled();
    expect(mockPatch).not.toHaveBeenCalled();
  });
});

describe('PERM-02: quyền bị chặn vĩnh viễn', () => {
  it('hiện nút "Mở Cài đặt" và bấm thì mở Cài đặt hệ thống', () => {
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    mockImp = {
      ...base,
      state: { phase: 'error', message: 'Cần quyền Camera', needsSettings: true },
    };
    const r = render();
    press(r, 'Mở Cài đặt');
    expect(open).toHaveBeenCalledTimes(1);
    open.mockRestore();
  });

  it('lỗi thường (không bị chặn vĩnh viễn): không có nút "Mở Cài đặt"', () => {
    mockImp = { ...base, state: { phase: 'error', message: 'Lỗi khác' } };
    const r = render();
    expect(r.root.findAll((n) => n.props.accessibilityLabel === 'Mở Cài đặt')).toHaveLength(0);
  });
});

it('Link: chạm thì ra ô dán link, dán xong mới đọc được', () => {
  mockImp = { ...base, state: { phase: 'idle' } };
  const r = render();
  const field = () =>
    r.root.findAll((n) => n.props.label === 'Link bài viết' && n.props.onChangeText);
  press(r, 'Chọn tệp');
  expect(field()).toHaveLength(0);
  press(r, 'Link bài viết');
  act(() => field()[0]!.props.onChangeText('vi.wikipedia.org/wiki/HTML'));
  jest.useFakeTimers();
  press(r, 'Đọc bài viết');
  jest.runAllTimers();
  jest.useRealTimers();
  expect(base.startUrl).toHaveBeenCalledWith('https://vi.wikipedia.org/wiki/HTML');
});

describe('xem lại nội dung', () => {
  const review = {
    ...base,
    state: { phase: 'review' },
    filename: 'a.pdf',
    title: 'a',
    canSend: true,
    pages: [{ page: 1, text: 'x' }],
  };
  const shown = (r: ReactTestRenderer) => JSON.stringify(r.toJSON());

  it('nút tạo khoá và lỗi gửi luôn ghim dưới đáy, tài liệu dài mấy cũng không phải cuộn', () => {
    mockImp = { ...review, error: 'Mất mạng' };
    const r = render();
    expect(isPinned(r, 'Tạo khoá')).toBe(true);
    expect(isPinned(r, 'Đổi tệp')).toBe(true);
    expect(r.root.findByType(ScrollView).findAll((n) => n.props.children === 'Mất mạng')).toEqual(
      [],
    );
    expect(shown(r)).toContain('Mất mạng');
    press(r, 'Tạo khoá');
    expect(base.send).toHaveBeenCalledTimes(1);
  });

  it('chỉ cho thấy tệp nào, bao nhiêu trang; không bày chữ đã tách ra', () => {
    mockImp = {
      ...review,
      pages: [
        { page: 1, text: 'chữ trang một' },
        { page: 2, text: 'chữ trang hai' },
      ],
    };
    const s = shown(render());
    expect(s).toContain('a.pdf');
    expect(s).toContain('2 trang');
    expect(s).not.toMatch(/Trang 1|chữ trang|ký tự/);
  });

  it('có trang quét không đọc được thì báo bằng popup', () => {
    mockImp = { ...review, skippedPages: 2 };
    expect(shown(render())).toContain('Bỏ qua 2 trang quét');
  });

  it('thêm vào khoá có sẵn thì nút nói đúng việc', () => {
    mockParams = { courseId: 'c1' };
    mockImp = review;
    expect(isPinned(render(), 'Thêm vào khoá')).toBe(true);
  });

  it('Đổi tệp: chưa sửa gì thì đổi ngay, đã sửa thì hỏi trước', async () => {
    mockImp = review;
    const r = render();
    press(r, 'Đổi tệp');
    expect(mockDiscard).not.toHaveBeenCalled();
    expect(base.cancel).toHaveBeenCalledTimes(1);

    act(() =>
      r.root
        .find((n) => n.props.label === 'Tên khoá' && n.props.onChangeText)
        .props.onChangeText('b'),
    );
    mockDiscard.mockResolvedValue(false);
    await act(async () => press(r, 'Đổi tệp'));
    expect(mockDiscard).toHaveBeenCalledTimes(1);
    expect(base.cancel).toHaveBeenCalledTimes(1);
  });

  it('vừa gửi xong: không chớp lại khung Chọn tệp', () => {
    mockImp = { ...review, state: { phase: 'done' }, courseId: 'k9' };
    expect(shown(render())).not.toContain('Chọn tệp');
  });
});

it('đang đọc tệp: dừng được', () => {
  mockImp = { ...base, state: { phase: 'extracting', label: 'Nhận dạng trang 2/90' } };
  const r = render();
  expect(isPinned(r, 'Dừng')).toBe(true);
  press(r, 'Dừng');
  expect(base.cancel).toHaveBeenCalledTimes(1);
});

it('đang đọc tệp: khung Chọn tệp báo trạng thái', () => {
  mockImp = { ...base, state: { phase: 'extracting', label: 'Đang đọc trang 2' } };
  const r = render();
  expect(JSON.stringify(r.toJSON())).toContain('Đang đọc trang 2');
  expect(JSON.stringify(r.toJSON())).not.toContain('Chụp ảnh');
});
