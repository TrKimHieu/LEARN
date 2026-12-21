import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { SharePanel } from '../share-panel';

const m = () => ({ mutate: jest.fn(), isPending: false, error: null });
jest.mock('../sharing-api', () => ({
  useCourseMembers: () => ({ data: { members: [] } }),
  useShareLink: () => ({ data: { link: { url: 'https://x.test/share/t' } }, isLoading: false }),
  useRemoveMember: () => m(),
  useCreateShareLink: () => m(),
  useRevokeShareLink: () => m(),
}));
jest.mock('../nearby-share', () => ({ NearbySendButton: () => null }));
jest.mock('../nfc-share', () => ({ NfcWriteButton: () => null }));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/theme/theme', () => ({
  usePalette: () => jest.requireActual('@/theme/tokens').light,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/use-reduced-motion', () => ({ useReducedMotion: () => false }));

const texts = (r: ReactTestRenderer) =>
  r.root
    .findAll((n) => typeof n.props.children === 'string')
    .map((n) => n.props.children as string);

it('Gửi link là nút chính; Cách khác mới hiện Tắt link và Tạo link mới', () => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<SharePanel courseId="c1" courseTitle="Sinh" />);
  });
  expect(texts(r)).toContain('Gửi link');
  expect(texts(r)).not.toContain('Tắt link');
  act(() =>
    r.root
      .findAll((n) => n.props.label === 'Cách khác' && typeof n.props.onPress === 'function')[0]!
      .props.onPress(),
  );
  expect(texts(r)).toEqual(expect.arrayContaining(['Tạo link mới', 'Tắt link']));
});
