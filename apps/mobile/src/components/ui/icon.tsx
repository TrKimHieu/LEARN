import type { IconProps as PhosphorProps } from 'phosphor-react-native';
import { ArrowCounterClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowCounterClockwise';
import { ArrowLeftIcon } from 'phosphor-react-native/src/icons/ArrowLeft';
import { ArrowRightIcon } from 'phosphor-react-native/src/icons/ArrowRight';
import { CaretDownIcon } from 'phosphor-react-native/src/icons/CaretDown';
import { CaretLeftIcon } from 'phosphor-react-native/src/icons/CaretLeft';
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight';
import { CaretUpIcon } from 'phosphor-react-native/src/icons/CaretUp';
import { CheckIcon } from 'phosphor-react-native/src/icons/Check';
import { FlagIcon } from 'phosphor-react-native/src/icons/Flag';
import { ProhibitIcon } from 'phosphor-react-native/src/icons/Prohibit';
import { SpeakerHighIcon } from 'phosphor-react-native/src/icons/SpeakerHigh';
import { MicrophoneIcon } from 'phosphor-react-native/src/icons/Microphone';
import { StopIcon } from 'phosphor-react-native/src/icons/Stop';
import { SnowflakeIcon } from 'phosphor-react-native/src/icons/Snowflake';
import { LightningIcon } from 'phosphor-react-native/src/icons/Lightning';
import { BookOpenIcon } from 'phosphor-react-native/src/icons/BookOpen';
import { PlayIcon } from 'phosphor-react-native/src/icons/Play';
import { CheckCircleIcon } from 'phosphor-react-native/src/icons/CheckCircle';
import { ClockIcon } from 'phosphor-react-native/src/icons/Clock';
import { DownloadSimpleIcon } from 'phosphor-react-native/src/icons/DownloadSimple';
import { EyeIcon } from 'phosphor-react-native/src/icons/Eye';
import { EyeSlashIcon } from 'phosphor-react-native/src/icons/EyeSlash';
import { FileTextIcon } from 'phosphor-react-native/src/icons/FileText';
import { FireIcon } from 'phosphor-react-native/src/icons/Fire';
import { GearIcon } from 'phosphor-react-native/src/icons/Gear';
import { GlobeIcon } from 'phosphor-react-native/src/icons/Globe';
import { HouseIcon } from 'phosphor-react-native/src/icons/House';
import { QuestionIcon } from 'phosphor-react-native/src/icons/Question';
import { InfoIcon } from 'phosphor-react-native/src/icons/Info';
import { ListIcon } from 'phosphor-react-native/src/icons/List';
import { BellIcon } from 'phosphor-react-native/src/icons/Bell';
import { BookmarkSimpleIcon } from 'phosphor-react-native/src/icons/BookmarkSimple';
import { HeartIcon } from 'phosphor-react-native/src/icons/Heart';
import { CoinsIcon } from 'phosphor-react-native/src/icons/Coins';
import { CopyIcon } from 'phosphor-react-native/src/icons/Copy';
import { LinkSimpleIcon } from 'phosphor-react-native/src/icons/LinkSimple';
import { ShareNetworkIcon } from 'phosphor-react-native/src/icons/ShareNetwork';
import { UsersIcon } from 'phosphor-react-native/src/icons/Users';
import { ListChecksIcon } from 'phosphor-react-native/src/icons/ListChecks';
import { PencilSimpleIcon } from 'phosphor-react-native/src/icons/PencilSimple';
import { PlusIcon } from 'phosphor-react-native/src/icons/Plus';
import { ShieldCheckIcon } from 'phosphor-react-native/src/icons/ShieldCheck';
import { SignOutIcon } from 'phosphor-react-native/src/icons/SignOut';
import { SparkleIcon } from 'phosphor-react-native/src/icons/Sparkle';
import { StackIcon } from 'phosphor-react-native/src/icons/Stack';
import { StarIcon } from 'phosphor-react-native/src/icons/Star';
import { TargetIcon } from 'phosphor-react-native/src/icons/Target';
import { TrashIcon } from 'phosphor-react-native/src/icons/Trash';
import { ArrowCircleDownIcon } from 'phosphor-react-native/src/icons/ArrowCircleDown';
import { BluetoothIcon } from 'phosphor-react-native/src/icons/Bluetooth';
import { CameraIcon } from 'phosphor-react-native/src/icons/Camera';
import { ContactlessPaymentIcon } from 'phosphor-react-native/src/icons/ContactlessPayment';
import { ImageIcon } from 'phosphor-react-native/src/icons/Image';
import { DotsThreeIcon } from 'phosphor-react-native/src/icons/DotsThree';
import { TrendUpIcon } from 'phosphor-react-native/src/icons/TrendUp';
import { TrophyIcon } from 'phosphor-react-native/src/icons/Trophy';
import { UploadSimpleIcon } from 'phosphor-react-native/src/icons/UploadSimple';
import { UserIcon } from 'phosphor-react-native/src/icons/User';
import { WarningIcon } from 'phosphor-react-native/src/icons/Warning';
import { XIcon } from 'phosphor-react-native/src/icons/X';
import { StyleSheet, View } from 'react-native';
import { usePalette } from '@/theme/theme';
import { isRTL } from '@/i18n/direction';

/**
 * Bộ icon Phosphor — cùng họ icon với web (`apps/web/src/components/ui/icon.tsx`), cùng tên.
 * Import từng icon theo đường dẫn riêng: import từ gốc package kéo cả ~1500 icon vào bundle.
 */
const ICONS = {
  home: HouseIcon,
  layers: StackIcon,
  trend: TrendUpIcon,
  more: DotsThreeIcon,
  settings: GearIcon,
  globe: GlobeIcon,
  plus: PlusIcon,
  'arrow-right': ArrowRightIcon,
  'arrow-left': ArrowLeftIcon,
  check: CheckIcon,
  'circle-check': CheckCircleIcon,
  x: XIcon,
  alert: WarningIcon,
  info: InfoIcon,
  help: QuestionIcon,
  sparkles: SparkleIcon,
  upload: UploadSimpleIcon,
  download: DownloadSimpleIcon,
  'download-circle': ArrowCircleDownIcon,
  camera: CameraIcon,
  image: ImageIcon,
  bluetooth: BluetoothIcon,
  nfc: ContactlessPaymentIcon,
  file: FileTextIcon,
  clock: ClockIcon,
  star: StarIcon,
  edit: PencilSimpleIcon,
  trash: TrashIcon,
  target: TargetIcon,
  trophy: TrophyIcon,
  retry: ArrowCounterClockwiseIcon,
  'chevron-up': CaretUpIcon,
  'chevron-down': CaretDownIcon,
  'chevron-left': CaretLeftIcon,
  'chevron-right': CaretRightIcon,
  flame: FireIcon,
  'book-check': ListChecksIcon,
  logout: SignOutIcon,
  user: UserIcon,
  shield: ShieldCheckIcon,
  eye: EyeIcon,
  'eye-off': EyeSlashIcon,
  list: ListIcon,
  bell: BellIcon,
  copy: CopyIcon,
  coins: CoinsIcon,
  heart: HeartIcon,
  bookmark: BookmarkSimpleIcon,
  link: LinkSimpleIcon,
  share: ShareNetworkIcon,
  users: UsersIcon,
  flag: FlagIcon,
  prohibit: ProhibitIcon,
  speaker: SpeakerHighIcon,
  mic: MicrophoneIcon,
  stop: StopIcon,
  snowflake: SnowflakeIcon,
  bolt: LightningIcon,
  book: BookOpenIcon,
  play: PlayIcon,
} as const;

export type IconName = keyof typeof ICONS;

/** Icon chỉ hướng đọc: lật khi giao diện phải sang trái. */
const FLIPS = new Set<IconName>([
  'arrow-left',
  'arrow-right',
  'chevron-left',
  'chevron-right',
  'logout',
  'list',
  'book-check',
]);
const styles = StyleSheet.create({ flip: { transform: [{ scaleX: -1 }] } });

export function Icon({
  name,
  size = 20,
  color,
  filled = false,
  weight,
}: {
  name: IconName;
  size?: number;
  color?: string;
  filled?: boolean;
  weight?: PhosphorProps['weight'];
}) {
  const p = usePalette();
  const Component = ICONS[name];
  // Icon luôn đi kèm chữ hoặc nhãn riêng — với trình đọc màn hình, hình chỉ là trang trí.
  return (
    <View aria-hidden style={isRTL && FLIPS.has(name) ? styles.flip : undefined}>
      <Component
        size={size}
        color={color ?? p.fg}
        weight={weight ?? (filled ? 'fill' : 'regular')}
      />
    </View>
  );
}
