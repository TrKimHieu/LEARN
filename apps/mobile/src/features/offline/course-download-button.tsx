import { Button, InlineError, Notice } from '@/components/ui';
import { errorText } from '@/lib/api-client';
import { useCourseDownload } from './downloads-api';

/** Tải khoá về máy để học, luyện tập và chấm bài khi mất mạng. */
export function CourseDownloadButton({ courseId }: { courseId: string }) {
  const { available, downloaded, ratio, error, start } = useCourseDownload(courseId);
  if (!available) return null;
  if (ratio === null && downloaded) return <Notice icon="circle-check">Đã tải về máy</Notice>;
  return (
    <>
      <Button
        label={ratio === null ? 'Tải về máy' : `Đang tải ${Math.round(ratio * 100)}%`}
        icon="download"
        variant="secondary"
        fullWidth
        disabled={ratio !== null}
        onPress={start}
      />
      {error && ratio === null && (
        <InlineError>{`Không tải được khoá học. ${errorText(error, 'Vui lòng thử lại.')}`}</InlineError>
      )}
    </>
  );
}
