import { useState } from 'react';
import { Button, Card, InlineError, Segmented, Txt } from '@/components/ui';
import { useCostLabel } from '@/features/credits/credits-api';
import { confirmAction } from '@/lib/dialog';
import { errorText } from '@/lib/api-client';
import { space } from '@/theme/tokens';
import { useGenerateLessons } from '../ai-api';
import { lengthWarning } from '../length-warning';

type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
const DIFFICULTIES: { value: Difficulty; label: string }[] = [
  { value: 'EASY', label: 'Dễ' },
  { value: 'MEDIUM', label: 'Vừa' },
  { value: 'HARD', label: 'Khó' },
];

/**
 * Chọn độ khó rồi tạo AI Job sinh bài học. Màn giữ job đang chạy (`busy`) và hiển thị tiến trình;
 * thẻ này chỉ tạo job và báo lại id qua `onStarted`.
 */
export function GenerateLessonsCard({
  courseId,
  hasExtractedDoc,
  chunkCount,
  documentsLoading,
  busy,
  onStarted,
}: {
  courseId: string;
  hasExtractedDoc: boolean;
  /** Tổng số đoạn của các tài liệu đã trích, để cảnh báo quá ngắn hoặc quá dài. */
  chunkCount: number;
  documentsLoading: boolean;
  busy: boolean;
  onStarted: (jobId: string) => void;
}) {
  const generate = useGenerateLessons(courseId);
  const costLabel = useCostLabel();
  const [difficulty, setDifficulty] = useState<Difficulty>('MEDIUM');
  const [error, setError] = useState<unknown>(null);

  async function handleGenerate() {
    setError(null);
    const warning = lengthWarning(chunkCount);
    if (
      warning &&
      !(await confirmAction({ ...warning, confirmLabel: 'Vẫn sinh', destructive: false }))
    )
      return;
    try {
      const job = await generate.mutateAsync({ difficulty });
      onStarted(job.id);
    } catch (err) {
      setError(err);
    }
  }

  return (
    <>
      <Card style={{ gap: space.md, marginBottom: space.lg }}>
        <Txt variant="smallStrong">Sinh bài học bằng AI</Txt>
        {/* Độ khó bài tập AI sẽ soạn (đi vào prompt `lesson@3`). */}
        <Segmented
          label="Độ khó bài tập"
          value={difficulty}
          options={DIFFICULTIES}
          onChange={setDifficulty}
          disabled={busy || generate.isPending}
        />
        <Button
          label={generate.isPending ? 'Đang gửi…' : costLabel('Sinh bài học', 'COURSE')}
          icon="sparkles"
          loading={generate.isPending}
          disabled={busy || !hasExtractedDoc}
          onPress={() => void handleGenerate()}
        />
        {/* Lý do nút xám phải nhìn thấy được — nút disabled không có tooltip. */}
        {!hasExtractedDoc && !documentsLoading && (
          <Txt variant="small" tone="subtle" style={{ textAlign: 'center' }}>
            Chưa có tài liệu sẵn sàng
          </Txt>
        )}
      </Card>

      {Boolean(error) && (
        <InlineError style={{ marginBottom: space.md }}>
          {errorText(error, 'Không sinh được bài học, vui lòng thử lại.')}
        </InlineError>
      )}
    </>
  );
}
