import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { refreshCredits } from '@/features/credits/credits-api';
import { StyleSheet, View } from 'react-native';
import { Mascot } from '@/components/mascot';
import { Button, Card, Icon, InlineError, ProgressBar, Txt } from '@/components/ui';
import { errorText, isNotFound } from '@/lib/api-client';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { confirmStopAi } from '../confirm-stop';
import { partialFailuresOf, useAiJob, useCancelAiJob } from '../ai-api';

/**
 * Tiến độ AI Job — port của `apps/web/src/features/ai/components/ai-job-progress.tsx`: % + nhãn bước + mascot
 * theo trạng thái (một trong bốn vị trí `[SPEC]` §13.1 cho phép mascot), cập nhật trực tiếp.
 */
function Panel({ children }: { children: React.ReactNode }) {
  return (
    <Card style={styles.panel}>
      <View accessibilityLiveRegion="polite" style={styles.inner}>
        {children}
      </View>
    </Card>
  );
}

export function AiJobProgress({ jobId, onDone }: { jobId: string; onDone: () => void }) {
  const p = usePalette();
  const job = useAiJob(jobId);
  const cancel = useCancelAiJob(jobId);
  const status = job.data?.status;
  const partial = partialFailuresOf(job.data?.error);

  // Job hỏng thì máy chủ đã hoàn credit: số dư trên màn phải theo kịp.
  const client = useQueryClient();
  useEffect(() => {
    if (status === 'FAILED') void refreshCredits(client);
  }, [status, client]);

  useEffect(() => {
    // Xong trọn vẹn thì tự đi tiếp sau một nhịp; xong MỘT PHẦN thì để người dùng đọc phần thiếu.
    if (status === 'SUCCEEDED' && partial.length === 0) {
      const t = setTimeout(() => onDone(), 900);
      return () => clearTimeout(t);
    }
  }, [status, partial.length, onDone]);

  if (job.isLoading) {
    return (
      <Panel>
        <Mascot state="thinking" size={80} />
        <Txt variant="small" tone="subtle">
          Đang tải tiến độ…
        </Txt>
      </Panel>
    );
  }

  // Rớt mạng giữa chừng vẫn còn tiến độ đã biết; lượt hỏi sau tự nối lại.
  if (!job.data) {
    return (
      <Panel>
        <Mascot state="alerting" size={80} />
        <Txt variant="smallStrong" style={styles.center}>
          {errorText(job.error, 'Không tải được tiến độ.')}
        </Txt>
        {isNotFound(job.error) ? (
          <Button label="Đóng" variant="secondary" onPress={() => onDone()} />
        ) : (
          <Button
            label="Thử lại"
            icon="retry"
            variant="secondary"
            onPress={() => void job.refetch()}
          />
        )}
      </Panel>
    );
  }

  const j = job.data;

  if (j.status === 'QUEUED' || j.status === 'RUNNING') {
    const queued = j.status === 'QUEUED';
    return (
      <Panel>
        <Mascot state={queued ? 'thinking' : 'working'} size={88} />
        <Txt variant="caption" tone="subtle">
          {queued ? 'Đang chờ đến lượt' : 'AI đang soạn bài'}
        </Txt>
        <Txt variant="bodyStrong" style={styles.center}>
          {queued ? 'Sắp bắt đầu…' : (j.progressLabel ?? 'Đang xử lý…')}
        </Txt>
        <View style={{ alignSelf: 'stretch', gap: 6 }}>
          <ProgressBar
            value={Math.max(4, j.progress)}
            max={100}
            label={`Tiến độ tạo bài học: ${j.progress}%`}
          />
          <Txt variant="caption" tone="subtle" style={styles.center}>
            {j.progress}%
          </Txt>
        </View>
        {cancel.error && (
          <InlineError>{`Chưa dừng được. ${errorText(cancel.error, 'Vui lòng thử lại.')}`}</InlineError>
        )}
        <Button
          label={cancel.isPending ? 'Đang dừng…' : 'Dừng'}
          variant="ghost"
          size="sm"
          disabled={cancel.isPending}
          onPress={() => void confirmStopAi(j.status).then((ok) => ok && cancel.mutate())}
        />
      </Panel>
    );
  }

  if (j.status === 'SUCCEEDED') {
    // PARTIAL của HANDBOOK: job SUCCEEDED nhưng một số node outline không sinh được bài hợp lệ.
    if (partial.length > 0) {
      return (
        <Panel>
          <Mascot state="alerting" size={80} />
          <Txt variant="smallStrong" style={styles.center}>
            Còn {partial.length} phần chưa tạo được
          </Txt>
          <View style={{ alignSelf: 'stretch', gap: space.xs }}>
            {partial.map((f) => (
              <View
                key={f.node}
                style={[styles.failure, { borderColor: p.line, backgroundColor: p.panel2 }]}
              >
                <Txt variant="caption">{f.node}</Txt>
              </View>
            ))}
          </View>
          <Button label="Xem bài học đã tạo" onPress={() => onDone()} />
        </Panel>
      );
    }
    return (
      <Panel>
        <Mascot state="celebrate" size={88} />
        <View style={styles.row}>
          <Icon name="circle-check" size={18} filled color={p.ok} />
          <Txt variant="bodyStrong">Hoàn tất! Bài học đã sẵn sàng.</Txt>
        </View>
      </Panel>
    );
  }

  // Huỷ là hành động chủ động của người dùng, không phải lỗi — không dùng mascot cảnh báo.
  const cancelled = j.status === 'CANCELLED';
  return (
    <Panel>
      <Mascot state={cancelled ? 'idle' : 'alerting'} size={80} />
      <Txt variant="smallStrong">
        {cancelled ? 'Đã dừng tạo bài.' : 'Tạo bài học thất bại. Credit đã được hoàn.'}
      </Txt>
      {/* AI_GENERATION_FAILED mang thông báo thô của thư viện: không đưa cho người học. */}
      {j.error?.message && j.error.code !== 'AI_GENERATION_FAILED' && !cancelled && (
        <Txt variant="caption" tone="subtle" style={styles.center}>
          {j.error.message}
        </Txt>
      )}
      <Button label="Thử lại" icon="retry" onPress={() => onDone()} />
    </Panel>
  );
}

const styles = StyleSheet.create({
  panel: { paddingVertical: space.xxl },
  inner: { alignItems: 'center', gap: space.md },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  failure: { borderWidth: 1, borderRadius: radius.control, padding: space.sm },
});
