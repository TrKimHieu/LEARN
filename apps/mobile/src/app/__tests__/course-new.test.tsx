import { Linking } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import NewCourseScreen from '../course/new';

const mockReplace = jest.fn();
const mockPatch = jest.fn();
const mockCreate = jest.fn();
let mockImp: Record<string, unknown>;
let mockTarget: unknown;
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('@/lib/use-unsaved', () => ({ useUnsavedGuard: () => undefined }));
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
  setFilename: jest.fn(),
  title: '',
  setTitle: jest.fn(),
  pages: [],
  setPageText: jest.fn(),
  skippedPages: 0,
  chars: 0,
  canSend: false,
  error: null,
  start: jest.fn(),
  startCamera: jest.fn(),
  startLibrary: jest.fn(),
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
] as const)('Chọn tệp mở bảng nguồn; %s gọi %s', (label, fn) => {
  mockImp = { ...base, state: { phase: 'idle' } };
  const r = render();
  press(r, 'Chọn tệp');
  press(r, label);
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
    press(r, 'Chụp ảnh');
    expect(base.startCamera).toHaveBeenCalledTimes(1);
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
