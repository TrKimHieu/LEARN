import { useState } from 'react';
import { Button, Card, ChoiceList, InlineError, Screen, Segmented, Txt } from '@/components/ui';
import { language, tr } from '@/i18n';
import { isRTL, restartApp, setNativeDirection } from '@/i18n/direction';
import { LANGUAGES, type Direction, type Language } from '@/i18n/languages';
import { readDirection, saveDirection, saveLanguage } from '@/i18n/storage';
import { confirmAction } from '@/lib/dialog';
import { space } from '@/theme/tokens';

const OPTIONS = LANGUAGES.map((l) => ({ value: l.code, label: l.name }));
const DIRECTIONS: { value: Direction; label: string }[] = [
  { value: 'ltr', label: tr('Trái sang phải') },
  { value: 'rtl', label: tr('Phải sang trái') },
];

/** Chọn ngôn ngữ và hướng giao diện. Hướng nhớ riêng cho từng ngôn ngữ. */
export default function LanguageScreen() {
  const [code, setCode] = useState<Language>(language);
  const [direction, setDirection] = useState<Direction>(isRTL ? 'rtl' : 'ltr');
  const [failed, setFailed] = useState(false);
  const changed = code !== language || direction !== (isRTL ? 'rtl' : 'ltr');

  const pick = (next: Language) => {
    setCode(next);
    setDirection(next === language ? (isRTL ? 'rtl' : 'ltr') : readDirection(next));
  };

  const apply = async () => {
    const ok = await confirmAction({
      title: tr('Khởi động lại ứng dụng?'),
      message: tr('Ngôn ngữ và hướng giao diện mới có hiệu lực sau khi khởi động lại.'),
      confirmLabel: tr('Khởi động lại'),
      destructive: false,
    });
    if (!ok) return;
    try {
      saveLanguage(code);
      saveDirection(code, direction);
      setNativeDirection(direction);
      await restartApp();
    } catch {
      setFailed(true);
    }
  };

  return (
    <Screen width="reading">
      <ChoiceList label={tr('Ngôn ngữ')} options={OPTIONS} value={code} onChange={pick} />
      <Card style={{ gap: space.md }}>
        <Txt variant="heading">{tr('Hướng giao diện')}</Txt>
        <Segmented
          label={tr('Hướng giao diện')}
          value={direction}
          options={DIRECTIONS}
          onChange={setDirection}
        />
      </Card>
      {failed && <InlineError>{tr('Chưa đổi được ngôn ngữ, vui lòng thử lại.')}</InlineError>}
      <Button label={tr('Áp dụng')} fullWidth disabled={!changed} onPress={() => void apply()} />
    </Screen>
  );
}
