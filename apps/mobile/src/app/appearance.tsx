import { Screen } from '@/components/ui';
import { ThemePicker } from '@/features/settings/components/theme-picker';

export default function AppearanceScreen() {
  return (
    <Screen width="reading">
      <ThemePicker />
    </Screen>
  );
}
