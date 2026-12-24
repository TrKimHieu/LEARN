import { useEffect } from 'react';
import { View } from 'react-native';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { playFeedback } from '@/lib/feedback';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { Confetti } from './celebrate';
import { Mascot } from './mascot';
import { Button, Screen, Txt } from './ui';
import { PopIn } from './ui/pop-in';

/** Hết một phiên ôn (header của màn đã ẩn từ `SessionTop`): mascot ăn mừng, pháo giấy, một dòng tổng kết và bước tiếp theo. */
export function SessionDone({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description: string;
  action: { label: string; onPress: () => void };
  /** Phần phụ dưới thẻ tổng kết, ví dụ hỏi ý kiến. */
  children?: React.ReactNode;
}) {
  const p = usePalette();
  useEffect(() => playFeedback('finish'), []);
  return (
    <View style={{ flex: 1, backgroundColor: p.app }}>
      <Screen width="reading" topInset>
        <View
          style={{
            flexGrow: 1,
            alignItems: 'center',
            justifyContent: 'center',
            gap: space.md,
            paddingVertical: space.xxl,
          }}
        >
          <PopIn>
            <Mascot state="celebrate" size={104} />
          </PopIn>
          <Txt variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>
            {title}
          </Txt>
          <Txt tone="subtle" style={{ textAlign: 'center' }}>
            {description}
          </Txt>
        </View>
        {children}
      </Screen>
      <ActionBar>
        <Button label={action.label} size="lg" style={{ flex: 1 }} onPress={action.onPress} />
      </ActionBar>
      <Confetti fire={1} />
    </View>
  );
}
