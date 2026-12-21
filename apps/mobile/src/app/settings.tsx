import { Redirect } from 'expo-router';
import { routes } from '@/lib/routes';

/** Cài đặt đã gộp vào tab Tôi; giữ route cho link cũ. */
export default function SettingsScreen() {
  return <Redirect href={routes.me} />;
}
