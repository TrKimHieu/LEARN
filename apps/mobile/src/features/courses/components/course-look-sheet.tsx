import { useRef, useState } from 'react';
import { View } from 'react-native';
import { CourseCover } from '@/components/course-cover';
import { Button, Field, InlineError, Sheet } from '@/components/ui';
import { COURSE_CODE_MAX, courseCode, type CourseDetail } from '@/contracts';
import { errorText } from '@/lib/api-client';
import { pickSquareImage } from '@/lib/pick-image';
import { confirmDiscard } from '@/lib/use-unsaved';
import { radius, space } from '@/theme/tokens';
import { useUpdateCourse } from '../courses-api';
import { tr } from '@/i18n';

type Look = Pick<CourseDetail, 'id' | 'title' | 'code' | 'coverImage'>;

/** Đổi ảnh và tên viết tắt của khoá — hai thứ hiện trên thanh đầu màn Học. */
export function CourseLookSheet({
  open,
  onClose,
  course,
}: {
  open: boolean;
  onClose: () => void;
  course: Look;
}) {
  const dirty = useRef(false);
  const done = () => {
    dirty.current = false;
    onClose();
  };
  const close = async () => {
    if (dirty.current && !(await confirmDiscard())) return;
    done();
  };
  return (
    <Sheet open={open} onClose={() => void close()} title={tr('Ảnh và tên viết tắt')}>
      {/* Gắn lại mỗi lần mở để bỏ phần sửa dở. */}
      {open && <LookForm course={course} onDone={done} onEdit={() => (dirty.current = true)} />}
    </Sheet>
  );
}

function LookForm({
  course,
  onDone,
  onEdit,
}: {
  course: Look;
  onDone: () => void;
  onEdit: () => void;
}) {
  const update = useUpdateCourse(course.id);
  const [code, setCode] = useState(course.code ?? '');
  const [cover, setCover] = useState(course.coverImage ?? null);
  const [pickFailed, setPickFailed] = useState(false);
  const changeCover = (next: string | null) => {
    setCover(next);
    onEdit();
  };
  const pick = async () => {
    setPickFailed(false);
    try {
      const next = await pickSquareImage();
      if (next) changeCover(next);
    } catch {
      setPickFailed(true);
    }
  };
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
        <CourseCover
          id={course.id}
          title={course.title}
          image={cover}
          style={{ width: 96, height: 96, borderRadius: radius.card }}
          initialSize={40}
        />
        <View style={{ flex: 1, gap: space.sm }}>
          <Button
            label={cover ? tr('Đổi ảnh') : tr('Chọn ảnh')}
            variant="secondary"
            fullWidth
            onPress={pick}
          />
          {cover && (
            <Button
              label={tr('Bỏ ảnh')}
              variant="ghost"
              fullWidth
              onPress={() => changeCover(null)}
            />
          )}
        </View>
      </View>
      {pickFailed && (
        <InlineError>{tr('Không đọc được ảnh này, vui lòng chọn ảnh khác.')}</InlineError>
      )}
      <Field
        label={tr('Tên viết tắt')}
        value={code}
        onChangeText={(v) => {
          setCode(v);
          onEdit();
        }}
        placeholder={courseCode(course.title)}
        maxLength={COURSE_CODE_MAX}
        autoCapitalize="characters"
        autoCorrect={false}
      />
      {update.error && (
        <InlineError>
          {errorText(update.error, tr('Không lưu được, vui lòng thử lại.'))}
        </InlineError>
      )}
      <Button
        label={tr('Lưu')}
        size="lg"
        fullWidth
        loading={update.isPending}
        onPress={() => update.mutate({ code, coverImage: cover }, { onSuccess: onDone })}
      />
    </>
  );
}
