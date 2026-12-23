import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  REPORT_REASON_LABEL,
  reportReasonSchema,
  type ReportReason,
  type ReportTargetType,
} from '@/contracts';
import {
  Button,
  Card,
  Divider,
  Field,
  Icon,
  InlineError,
  Notice,
  Screen,
  Txt,
} from '@/components/ui';
import { useReport } from '@/features/moderation/moderation-api';
import { errorText } from '@/lib/api-client';
import { useUnsavedGuard } from '@/lib/use-unsaved';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';

const TITLE: Record<ReportTargetType, string> = {
  COURSE: 'Báo cáo khoá học',
  USER: 'Báo cáo người dùng',
  LESSON: 'Báo cáo bài học',
  CARD: 'Báo cáo thẻ',
};

/** Báo cáo vi phạm Điều khoản (Apple 1.2) và nội dung AI. Mở với `type`, `id`, `label`. */
export default function ReportScreen() {
  const { type, id, label } = useLocalSearchParams<{
    type: ReportTargetType;
    id: string;
    label?: string;
  }>();
  const p = usePalette();
  const report = useReport();
  const [reason, setReason] = useState<ReportReason>();
  const [detail, setDetail] = useState('');

  useUnsavedGuard(!report.isSuccess && detail.trim().length > 0);

  if (report.isSuccess) {
    return (
      <Screen width="reading">
        <Notice icon="check">Đã gửi báo cáo. Chúng tôi sẽ xem xét trong vòng 24 giờ.</Notice>
        <Button label="Xong" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen width="reading">
      <Txt variant="body">
        {TITLE[type]}
        {label ? ` “${label}”` : ''}.
      </Txt>
      <View role="radiogroup" aria-label="Lý do báo cáo">
        <Card padded={false}>
          {reportReasonSchema.options.map((r, i) => (
            <View key={r}>
              {i > 0 && <Divider />}
              <Pressable
                role="radio"
                aria-checked={reason === r}
                onPress={() => setReason(r)}
                style={styles.row}
              >
                <Txt variant={reason === r ? 'smallStrong' : 'small'} style={{ flex: 1 }}>
                  {REPORT_REASON_LABEL[r]}
                </Txt>
                {reason === r && <Icon name="check" size={18} color={p.primary} />}
              </Pressable>
            </View>
          ))}
        </Card>
      </View>
      <Field
        label="Mô tả thêm (không bắt buộc)"
        value={detail}
        onChangeText={setDetail}
        multiline
        maxLength={1000}
      />
      {report.isError && (
        <InlineError>{errorText(report.error, 'Không gửi được báo cáo.')}</InlineError>
      )}
      <Button
        label="Gửi báo cáo"
        disabled={!reason || !id || !type}
        loading={report.isPending}
        onPress={() =>
          reason &&
          report.mutate({
            targetType: type,
            targetId: id,
            reason,
            detail: detail.trim() || undefined,
          })
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    minHeight: 52,
  },
});
