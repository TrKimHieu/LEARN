import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { ModalKeyboardFrame } from '@/components/keyboard-frame';
import {
  REPORT_REASON_LABEL,
  reportReasonSchema,
  type ReportReason,
  type ReportTargetType,
} from '@/contracts';
import { Button, ChoiceList, Field, InlineError, Screen, Txt } from '@/components/ui';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { useReport } from '@/features/moderation/moderation-api';
import { errorText } from '@/lib/api-client';
import { useUnsavedGuard } from '@/lib/use-unsaved';
import { tr } from '@/i18n';
import { serverText } from '@/i18n/server-text';

const TITLE: Record<ReportTargetType, string> = {
  COURSE: tr('Báo cáo khoá học'),
  USER: tr('Báo cáo người dùng'),
  LESSON: tr('Báo cáo bài học'),
  CARD: tr('Báo cáo thẻ'),
};

/** Lý do khi báo lỗi một câu hỏi. Máy chủ chỉ biết lý do chung nên chữ cụ thể đi trong `detail`. */
const QUESTION_ISSUES = [
  { value: 'answer', label: tr('Đáp án sai'), reason: 'OTHER' },
  { value: 'unclear', label: tr('Câu hỏi khó hiểu'), reason: 'OTHER' },
  { value: 'offtopic', label: tr('Không có trong bài học'), reason: 'OTHER' },
  { value: 'offensive', label: tr('Nội dung phản cảm'), reason: 'INAPPROPRIATE' },
  { value: 'other', label: tr('Lỗi khác'), reason: 'OTHER' },
] as const satisfies readonly { value: string; label: string; reason: ReportReason }[];
const REASONS = reportReasonSchema.options.map((r) => ({
  value: r,
  label: serverText(REPORT_REASON_LABEL[r]) ?? r,
  reason: r,
}));

/** Giới hạn `detail` của máy chủ. */
const DETAIL_MAX = 1000;
const NOTE_MAX_QUESTION = 700;

/**
 * Báo cáo vi phạm Điều khoản (Apple 1.2) và nội dung AI. Mở với `type`, `id`, `label`; có `question`
 * (đề của câu) thì là báo lỗi một câu hỏi trong bài học `id`.
 */
export default function ReportScreen() {
  const { type, id, label, question } = useLocalSearchParams<{
    type: ReportTargetType;
    id: string;
    label?: string;
    question?: string;
  }>();
  const report = useReport();
  const [picked, setPicked] = useState<string | null>(null);
  const [detail, setDetail] = useState('');

  useUnsavedGuard(!report.isSuccess && detail.trim().length > 0);

  const options: readonly { value: string; label: string; reason: ReportReason }[] = question
    ? QUESTION_ISSUES
    : REASONS;
  const choice = options.find((o) => o.value === picked);

  function send() {
    if (!choice) return;
    const note = detail.trim();
    const tail = [choice.label, note].filter(Boolean).join('\n');
    report.mutate(
      {
        targetType: type,
        targetId: id,
        reason: choice.reason,
        detail: question
          ? tr('Câu hỏi: “{0}”\n{1}', question.slice(0, DETAIL_MAX - tail.length - 20), tail)
          : note || undefined,
      },
      {
        onSuccess: () =>
          Alert.alert(tr('Đã gửi báo cáo'), tr('Chúng tôi sẽ xem xét trong vòng 24 giờ.'), [
            { text: tr('Xong'), onPress: () => router.back() },
          ]),
      },
    );
  }

  if (!id || !(type in TITLE)) return <Redirect href="/" />;

  return (
    <ModalKeyboardFrame>
      <Screen width="reading">
        {question && <Stack.Screen options={{ title: tr('Báo lỗi câu hỏi') }} />}
        <Txt variant="body">
          {question ? `“${question}”` : `${TITLE[type]}${label ? ` “${label}”` : ''}.`}
        </Txt>
        <ChoiceList
          label={question ? tr('Câu này sai ở đâu') : tr('Lý do báo cáo')}
          value={picked}
          options={options}
          onChange={setPicked}
        />
        <Field
          label={tr('Mô tả thêm (không bắt buộc)')}
          value={detail}
          onChangeText={setDetail}
          multiline
          maxLength={question ? NOTE_MAX_QUESTION : DETAIL_MAX}
        />
        {report.isError && (
          <InlineError>{errorText(report.error, tr('Không gửi được báo cáo.'))}</InlineError>
        )}
      </Screen>
      <ActionBar>
        <Button
          label={question ? tr('Gửi') : tr('Gửi báo cáo')}
          size="lg"
          style={{ flex: 1 }}
          disabled={!choice}
          loading={report.isPending}
          onPress={send}
        />
      </ActionBar>
    </ModalKeyboardFrame>
  );
}
