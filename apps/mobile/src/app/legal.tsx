import { Linking } from 'react-native';
import { Button, Screen } from '@/components/ui';
import { config } from '@/lib/config';

export default function LegalScreen() {
  return (
    <Screen width="reading">
      <Button
        label="Chính sách quyền riêng tư"
        variant="secondary"
        icon="info"
        onPress={() => void Linking.openURL(`${config.apiUrl}/privacy`)}
      />
      <Button
        label="Điều khoản sử dụng"
        variant="secondary"
        icon="info"
        onPress={() => void Linking.openURL(`${config.apiUrl}/terms`)}
      />
    </Screen>
  );
}
