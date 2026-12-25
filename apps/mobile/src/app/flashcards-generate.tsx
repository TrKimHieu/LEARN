import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import {
  Button,
  Card,
  ChoiceList,
  EmptyState,
  ErrorState,
  Icon,
  InlineError,
  LoadingState,
  ProgressBar,
  Screen,
  SectionTitle,
  Segmented,
  Txt,
} from '@/components/ui';
import { generationErrorText, generationState } from '@/features/flashcards/drafts-logic';
import {
  useActiveFlashcardJob,
  useCancelFlashcardJob,
  useCheckingFlashcardJob,
  useClearActiveFlashcardJob,
  useCourseDocuments,
  useCourseLessons,
  useCourseOptions,
  useFlashcardJob,
  useGenerateFlashcards,
  useGenerateFlashcardsFromText,
} from '@/features/flashcards/flashcards-api';
import { useCostLabel } from '@/features/credits/credits-api';
import { confirmStopAi } from '@/features/ai/confirm-stop';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { errorText } from '@/lib/api-client';
import { SourceSheet } from '@/features/import/components/source-sheet';
import { UploadFiles } from '@/features/import/components/upload-files';
import { stripExt } from '@/features/import/strip-ext';
import { type ImportedText, useImport } from '@/features/import/use-import';
import { routes } from '@/lib/routes';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';
import { serverText } from '@/i18n/server-text';

type Kind = 'lesson' | 'document';
const COUNTS = [
  { value: '5', label: '5' },
  { value: '10', label: '10' },
  { value: '20', label: '20' },
  { value: '30', label: '30' },
] as const;

/** Khớp giới hạn của `generateFlashcardsFromTextSchema`. */
const MAX_FILES = 10;
const MAX_CHARS = 100_000;

/** W2: AI tạo Thẻ nháp từ tài liệu vừa thêm, hoặc từ một bài học hay tài liệu của khoá. Thẻ nháp chưa có lịch ôn. */
export default function GenerateFlashcardsScreen() {
  const p = usePalette();
  const courses = useCourseOptions();
  // Mở từ bài học hoặc tài liệu thì params điền sẵn khoá và nguồn.
  const params = useLocalSearchParams<{ courseId?: string; kind?: Kind; sourceId?: string }>();
  const [picked, setCourseId] = useState<string | null>(params.courseId ?? null);
  // Mở từ một khoá thì lấy trong khoá đó; mở từ tab Thẻ thì thêm tài liệu ngay tại đây.
  const [mode, setMode] = useState<'upload' | 'course'>(params.courseId ? 'course' : 'upload');
  const imp = useImport('', { multiple: true });
  const [files, setFiles] = useState<ImportedText[]>([]);
  const [adding, setAdding] = useState(false);
  const reading = imp.state.phase === 'picking' || imp.state.phase === 'extracting';
  useEffect(() => {
    if (imp.state.phase === 'review') setFiles((v) => [...v, ...imp.files].slice(0, MAX_FILES));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mỗi lần đọc xong chỉ thêm một lần
  }, [imp.state.phase]);
  const options = courses.data?.courses ?? [];
  // Chỉ có một khoá thì khỏi bắt chọn.
  const courseId = picked ?? (options.length === 1 ? options[0]!.id : null);
  const course = options.find((c) => c.id === courseId);
  const [kind, setKind] = useState<Kind>(params.kind === 'document' ? 'document' : 'lesson');
  const [sourceId, setSourceId] = useState<string | null>(params.sourceId ?? null);
  const [count, setCount] = useState<(typeof COUNTS)[number]['value']>('10');
  // Lượt đang chạy từ lần mở trước: theo dõi tiếp thay vì cho sinh (và trả credit) lần nữa.
  const active = useActiveFlashcardJob();
  const checking = useCheckingFlashcardJob();
  const clearActive = useClearActiveFlashcardJob();
  const [jobId, setJobId] = useState<string | null>(active);
  // Máy chủ có thể báo sau khi màn đã mở.
  if (!jobId && active) setJobId(active);
  // Chỉ biết tên nguồn của lượt bấm ở màn này; lượt có từ trước có thể là của bài khác.
  const [startedLabel, setStartedLabel] = useState<string>();
  const [changingCourse, setChangingCourse] = useState(false);
  const costLabel = useCostLabel();
  const [formError, setFormError] = useState<string | null>(null);
  const lessons = useCourseLessons(kind === 'lesson' ? (courseId ?? '') : '');
  const documents = useCourseDocuments(kind === 'document' ? (courseId ?? '') : '');
  const generate = useGenerateFlashcards(courseId ?? '');
  const fromText = useGenerateFlashcardsFromText();
  const job = useFlashcardJob(jobId);
  const cancel = useCancelFlashcardJob(jobId);
  const state = generationState(job.data);

  const sources =
    kind === 'lesson'
      ? (lessons.data?.lessons ?? []).map((l) => ({ id: l.id, label: l.title }))
      : (documents.data?.documents ?? [])
          .filter((d) => d.status === 'EXTRACTED')
          .map((d) => ({ id: d.id, label: d.filename }));

  // Nguồn đã xoá hoặc chưa trích xong thì coi như chưa chọn.
  const chosen = sources.some((s) => s.id === sourceId) ? sourceId : null;
  // Mở từ một bài hay tài liệu cụ thể thì khỏi bắt chọn lại.
  const preset = chosen !== null && chosen === params.sourceId;

  async function start() {
    if (!ready) return;
    setFormError(null);
    try {
      const res =
        mode === 'upload'
          ? await fromText.mutateAsync({
              sources: files.map((f) => ({ name: f.name, text: f.text.slice(0, MAX_CHARS) })),
              count: Number(count),
            })
          : await generate.mutateAsync({
              ...(kind === 'lesson' ? { lessonId: chosen! } : { documentId: chosen! }),
              count: Number(count),
            });
      setJobId(res.id);
      setStartedLabel(chosenLabel);
    } catch (e) {
      setFormError(errorText(e, tr('Không bắt đầu được, vui lòng thử lại.')));
    }
  }

  // Đã bấm sinh (và chưa hỏng, chưa huỷ): chỉ còn việc theo dõi, cất phần chọn đi.
  const started = jobId !== null && state !== 'failed' && state !== 'cancelled';
  const list = kind === 'lesson' ? lessons : documents;
  const chosenLabel =
    mode === 'upload'
      ? files.length === 1
        ? stripExt(files[0]!.name)
        : undefined
      : sources.find((x) => x.id === chosen)?.label;
  const ready = mode === 'upload' ? files.length > 0 && !reading : !!courseId && !!chosen;

  useEffect(() => {
    if (state === 'done' && jobId) router.replace(routes.drafts(jobId, startedLabel));
    // Màn này đã báo lỗi rồi, tab Thẻ khỏi báo lại.
    if (state === 'failed') clearActive();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy khi trạng thái đổi
  }, [state, jobId]);

  // Mở từ một bài cụ thể: chờ danh sách về, không nháy phần chọn khoá.
  const presetLoading = !!params.sourceId && sourceId === params.sourceId && list.isLoading;
  return (
    <View style={{ flex: 1, backgroundColor: p.app }}>
      <Screen width="reading">
        {imp.element}
        {jobId && (
          <Card>
            <View style={{ gap: space.md }} accessibilityLiveRegion="polite">
              {started && (
                <>
                  <Txt variant="smallStrong">
                    {serverText(job.data?.progressLabel) ?? tr('Đang xếp hàng')}
                  </Txt>
                  <ProgressBar
                    value={job.data?.progress ?? 0}
                    max={100}
                    label={tr('Tiến độ tạo thẻ')}
                  />
                </>
              )}
              {state === 'cancelled' && <Txt variant="small">{tr('Đã huỷ.')}</Txt>}
              {state === 'failed' && (
                <InlineError>
                  {tr('{0} Credit đã được hoàn.', generationErrorText(job.data?.error))}
                </InlineError>
              )}
              {cancel.error && started && (
                <InlineError>
                  {tr('Chưa dừng được. {0}', errorText(cancel.error, tr('Vui lòng thử lại.')))}
                </InlineError>
              )}
              {job.error && (
                <InlineError>
                  {errorText(job.error, tr('Không theo dõi được tiến độ.'))}
                </InlineError>
              )}
            </View>
          </Card>
        )}
        {started ? (
          startedLabel && (
            <Card>
              <Txt variant="smallStrong">{startedLabel}</Txt>
            </Card>
          )
        ) : mode === 'course' && preset ? (
          <Card>
            <Txt variant="smallStrong">{chosenLabel}</Txt>
          </Card>
        ) : presetLoading ? (
          <LoadingState rows={1} height={52} label={tr('Đang tải')} />
        ) : (
          <>
            <Segmented
              label={tr('Cách tạo')}
              value={mode}
              options={
                [
                  { value: 'upload', label: tr('Thêm tài liệu') },
                  { value: 'course', label: tr('Từ khoá học') },
                ] as const
              }
              onChange={setMode}
            />
            {mode === 'upload' ? (
              <UploadFiles
                imp={imp}
                files={files}
                reading={reading}
                full={files.length >= MAX_FILES}
                onAdd={() => setAdding(true)}
                onRemove={(i) => setFiles((v) => v.filter((_, k) => k !== i))}
              />
            ) : !courses.data ? (
              courses.isLoading ? (
                <LoadingState rows={3} height={52} label={tr('Đang tải khoá học')} />
              ) : (
                <ErrorState
                  title={tr('Không tải được khoá học')}
                  description={errorText(courses.error, tr('Vui lòng thử lại.'))}
                  onRetry={() => void courses.refetch()}
                />
              )
            ) : options.length === 0 ? (
              <EmptyState
                title={tr('Chưa có khoá học nào')}
                action={{
                  label: tr('Tạo khoá học'),
                  onPress: () => router.replace(routes.newCourse),
                }}
              />
            ) : (
              <>
                {options.length > 1 && (
                  <View>
                    <SectionTitle title={tr('Khoá học')} />
                    {course && !changingCourse ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={tr('Khoá học {0}. Đổi', course.title)}
                        onPress={() => setChangingCourse(true)}
                      >
                        <Card>
                          <View
                            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}
                          >
                            <Txt variant="smallStrong" style={{ flex: 1 }}>
                              {course.title}
                            </Txt>
                            <Icon name="chevron-down" size={18} color={p.fg} />
                          </View>
                        </Card>
                      </Pressable>
                    ) : (
                      <ChoiceList
                        label={tr('Khoá học')}
                        value={courseId}
                        options={options.map((c) => ({ value: c.id, label: c.title }))}
                        onChange={(id) => {
                          setChangingCourse(false);
                          if (id === courseId) return;
                          setCourseId(id);
                          setSourceId(null);
                        }}
                      />
                    )}
                  </View>
                )}
                {courseId && !changingCourse && (
                  <>
                    <Segmented
                      label={tr('Nguồn')}
                      value={kind}
                      options={
                        [
                          { value: 'lesson', label: tr('Một bài học') },
                          { value: 'document', label: tr('Một tài liệu') },
                        ] as const
                      }
                      onChange={(v) => {
                        setKind(v);
                        setSourceId(null);
                      }}
                    />
                    {list.isLoading ? (
                      <LoadingState rows={3} height={52} label={tr('Đang tải danh sách')} />
                    ) : !list.data ? (
                      <ErrorState
                        title={tr('Không tải được danh sách')}
                        description={errorText(list.error, tr('Vui lòng thử lại.'))}
                        onRetry={() => void list.refetch()}
                      />
                    ) : sources.length === 0 ? (
                      <EmptyState
                        compact
                        title={
                          kind === 'lesson'
                            ? tr('Khoá này chưa có bài học')
                            : tr('Khoá này chưa có tài liệu đọc được')
                        }
                      />
                    ) : (
                      <ChoiceList
                        label={kind === 'lesson' ? tr('Bài học') : tr('Tài liệu')}
                        value={chosen}
                        options={sources.map((x) => ({ value: x.id, label: x.label }))}
                        onChange={setSourceId}
                      />
                    )}
                  </>
                )}
              </>
            )}
          </>
        )}
      </Screen>
      <SourceSheet open={adding} onClose={() => setAdding(false)} imp={imp} />
      {state === 'running' && (
        <ActionBar>
          <Button
            label={tr('Dừng')}
            variant="secondary"
            size="lg"
            style={{ flex: 1 }}
            loading={cancel.isPending}
            onPress={() => void confirmStopAi(job.data?.status).then((ok) => ok && cancel.mutate())}
          />
        </ActionBar>
      )}
      {ready && !started && !(mode === 'course' && changingCourse) && (
        <ActionBar>
          <View style={{ flex: 1, gap: space.sm }}>
            {formError && <InlineError>{formError}</InlineError>}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Txt variant="smallStrong">{tr('Tối đa')}</Txt>
              <View style={{ flex: 1 }}>
                <Segmented
                  label={tr('Số thẻ tối đa')}
                  value={count}
                  options={COUNTS}
                  onChange={setCount}
                />
              </View>
              <Txt variant="smallStrong">{tr('thẻ')}</Txt>
            </View>
            <Button
              label={costLabel(tr('Tạo thẻ bằng AI'), 'FLASHCARDS')}
              icon="sparkles"
              size="lg"
              fullWidth
              loading={generate.isPending || fromText.isPending || checking}
              onPress={() => void start()}
            />
          </View>
        </ActionBar>
      )}
    </View>
  );
}
