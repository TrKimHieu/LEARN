import { Card, Segmented, Txt } from '@/components/ui';
import { useTheme, type ThemePreference } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: tr('Tự động') },
  { value: 'light', label: tr('Sáng') },
  { value: 'dark', label: tr('Tối') },
];

export function ThemePicker() {
  const { preference, setPreference } = useTheme();
  return (
    <Card style={{ gap: space.md }}>
      <Txt variant="heading">{tr('Giao diện')}</Txt>
      <Segmented
        label={tr('Giao diện')}
        value={preference}
        options={THEMES}
        onChange={setPreference}
      />
    </Card>
  );
}
