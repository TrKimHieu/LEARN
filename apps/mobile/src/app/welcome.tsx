import { router } from 'expo-router';
import { View } from 'react-native';
import { Mascot } from '@/components/mascot';
import { Button, Card, Screen, Txt } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { GoalPicker } from '@/features/me/goal-picker';
import { ReminderToggle } from '@/features/reviews/components/review-entry';
import { routes } from '@/lib/routes';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

/** Lần đầu vào app (spec §4 5.1): đặt mục tiêu, giờ nhắc rồi chọn tài liệu đầu tiên. */
export default function WelcomeScreen() {
  const { user } = useAuth();
  return (
    <View style={{ flex: 1 }}>
      <Screen width="reading">
        <View
          style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.md }}
        >
          <Mascot state="celebrate" size={112} />
          <Txt variant="title" style={{ textAlign: 'center' }}>
            {user?.displayName ? tr('Chào {0}', user.displayName) : tr('Chào bạn')}
          </Txt>
          <Txt tone="subtle" style={{ textAlign: 'center' }}>
            {tr('Biến tài liệu của bạn thành bài học, bài tập và thẻ ghi nhớ.')}
          </Txt>
        </View>
        <Card style={{ gap: space.sm }}>
          <Txt variant="heading">{tr('Mục tiêu mỗi ngày')}</Txt>
          <GoalPicker />
        </Card>
        <Card>
          <ReminderToggle />
        </Card>
      </Screen>
      <ActionBar>
        <View style={{ flex: 1, gap: space.sm }}>
          <Button
            label={tr('Chọn tài liệu đầu tiên')}
            icon="upload"
            size="lg"
            fullWidth
            onPress={() => router.replace(routes.newCourse)}
          />
          <Button label={tr('Để sau')} variant="ghost" fullWidth onPress={() => router.back()} />
        </View>
      </ActionBar>
    </View>
  );
}
