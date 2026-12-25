import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { FlashcardDraft } from '@/contracts';
import {
  Button,
  Card,
  ChoiceList,
  Divider,
  EmptyState,
  ErrorState,
  Field,
  Icon,
  IconButton,
  InlineError,
  LoadingState,
  MenuGroup,
  MenuItem,
  Screen,
  Sheet,
  Txt,
} from '@/components/ui';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { FeedbackPrompt } from '@/features/feedback/feedback-prompt';
import { CARD_LIMITS, counter, sideError } from '@/features/flashcards/card-limits';
import { acceptLabel, selectAll, toggle, withoutIds } from '@/features/flashcards/drafts-logic';
import {
  useAcceptDrafts,
  useCourseOptions,
  useDecks,
  useDeleteDraft,
  useDrafts,
  usePatchDraft,
} from '@/features/flashcards/flashcards-api';
import { errorText } from '@/lib/api-client';
import { confirmAction } from '@/lib/dialog';
import { routes } from '@/lib/routes';
import { confirmDiscard } from '@/lib/use-unsaved';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n';

/** W2: duyệt Thẻ nháp: sửa, bỏ bớt, chấp nhận vào bộ có sẵn hoặc bộ mới. */
export default function DraftsScreen() {
  const p = usePalette();
  const { job, title } = useLocalSearchParams<{ job?: string; title?: string }>();
  const drafts = useDrafts(job);
  const decks = useDecks();
  const courses = useCourseOptions();
  const accept = useAcceptDrafts();
  const discard = useDeleteDraft();
  const list = drafts.data?.drafts ?? [];
  // Mặc định chọn hết (web: selectAll); chỉ giữ những id người dùng bỏ chọn, nên thẻ mới tải về tự được chọn.
  const [unselected, setUnselected] = useState<Set<string>>(new Set());
  const [target, setTarget] = useState<string | 'new'>('new');
  const [picking, setPicking] = useState(false);
  // Chưa gõ thì lấy tên bài vừa sinh, không có thì tên khoá: khỏi gõ, và không ra một loạt bộ trùng tên.
  const [typed, setNewTitle] = useState<string | null>(null);
  const source =
    title ?? courses.data?.courses.find((c) => c.id === list[0]?.courseId)?.title ?? tr('Thẻ AI');
  const newTitle = typed ?? source.slice(0, CARD_LIMITS.title);
  const deck = decks.data?.decks.find((k) => k.id === target);
  const targetLabel = deck?.title ?? tr('Bộ mới: {0}', newTitle.trim());
  const [error, setError] = useState<string | null>(null);
  const selected = new Set(
    [...selectAll(list.map((d) => d.id))].filter((id) => !unselected.has(id)),
  );

  async function onAccept() {
    if (selected.size === 0) return;
    if (target === 'new' && !newTitle.trim()) return setPicking(true);
    const rest = list.filter((d) => !selected.has(d.id));
    setError(null);
    try {
      const res = await accept.mutateAsync({
        draftIds: [...selected],
        ...(target === 'new' ? { newDeckTitle: newTitle.trim() } : { deckId: target }),
      });
      if (
        rest.length > 0 &&
        (await confirmAction({
          title: tr('Xoá {0} thẻ không chọn?', rest.length),
          message: tr('Giữ lại thì các thẻ này vẫn chờ duyệt.'),
          confirmLabel: tr('Xoá'),
          cancelLabel: tr('Giữ lại'),
        }))
      )
        // Xoá sót thì thẻ vẫn nằm ở mục chờ duyệt, xoá lại được.
        await Promise.allSettled(rest.map((d) => discard.mutateAsync(d.id)));
      router.replace(routes.deck(res.deckId));
    } catch (e) {
      setError(errorText(e, tr('Không thêm được thẻ, vui lòng thử lại.')));
    }
  }

  if (drafts.isLoading)
    return (
      <Screen width="reading">
        <LoadingState rows={3} height={72} label={tr('Đang tải thẻ vừa tạo')} />
      </Screen>
    );
  if (!drafts.data) {
    return (
      <Screen width="reading">
        <ErrorState
          title={tr('Không tải được thẻ vừa tạo')}
          description={errorText(drafts.error, tr('Vui lòng thử lại.'))}
          onRetry={() => drafts.refetch()}
        />
      </Screen>
    );
  }
  if (list.length === 0) {
    return (
      <Screen width="reading">
        <EmptyState
          title={tr('Không còn thẻ nào chờ duyệt')}
          action={{
            label: tr('Tạo thẻ bằng AI'),
            onPress: () => router.replace(routes.generateCards),
          }}
        />
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Screen width="reading">
        {list.length > 1 && (
          <Button
            label={selected.size === list.length ? tr('Bỏ chọn tất cả') : tr('Chọn tất cả')}
            variant="ghost"
            style={{ alignSelf: 'flex-end' }}
            onPress={() =>
              setUnselected(
                selected.size === list.length ? selectAll(list.map((d) => d.id)) : new Set(),
              )
            }
          />
        )}
        <Card padded={false}>
          {list.map((d, i) => (
            <View key={d.id}>
              {i > 0 && <Divider />}
              <DraftRow
                draft={d}
                checked={selected.has(d.id)}
                onToggle={() => setUnselected((s) => toggle(s, d.id))}
                onDeleted={() => setUnselected((s) => withoutIds(s, [d.id]))}
              />
            </View>
          ))}
        </Card>

        {/* Hỏi sau khi đã xem thẻ, không hỏi lúc vừa sinh xong. */}
        <FeedbackPrompt
          title={tr('Thẻ AI thế nào?')}
          items={[
            {
              topic: 'FLASHCARD_AI',
              question: 'QUALITY',
              label: tr('Thẻ AI tạo ra có dùng được không?'),
            },
          ]}
        />
      </Screen>
      <ActionBar>
        <View style={{ flex: 1, gap: space.sm }}>
          {error && <InlineError>{error}</InlineError>}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('Thêm vào {0}. Đổi', targetLabel)}
            onPress={() => setPicking(true)}
            style={styles.target}
          >
            <Txt variant="small" tone="subtle">
              {tr('Thêm vào')}
            </Txt>
            <Txt variant="smallStrong" numberOfLines={1} style={{ flex: 1, textAlign: 'right' }}>
              {targetLabel}
            </Txt>
            <Icon name="chevron-down" size={18} color={p.fg} />
          </Pressable>
          <Button
            label={acceptLabel(selected.size)}
            size="lg"
            fullWidth
            disabled={selected.size === 0}
            loading={accept.isPending || discard.isPending}
            onPress={() => void onAccept()}
          />
        </View>
      </ActionBar>
      <Sheet open={picking} onClose={() => setPicking(false)} title={tr('Thêm vào')}>
        <ChoiceList
          label={tr('Thêm vào')}
          value={target}
          options={[
            { value: 'new', label: tr('Bộ thẻ mới') },
            ...(decks.data?.decks ?? []).map((k) => ({ value: k.id, label: k.title })),
          ]}
          onChange={(v) => {
            setTarget(v);
            // Bộ có sẵn thì chọn là xong; bộ mới còn ô tên để sửa.
            if (v !== 'new') setPicking(false);
          }}
        />
        {target === 'new' && (
          <>
            <Field
              label={tr('Tên bộ thẻ mới')}
              value={newTitle}
              onChangeText={setNewTitle}
              maxLength={CARD_LIMITS.title}
            />
            <Button
              label={tr('Xong')}
              fullWidth
              disabled={!newTitle.trim()}
              onPress={() => setPicking(false)}
            />
          </>
        )}
      </Sheet>
    </View>
  );
}

function DraftRow({
  draft,
  checked,
  onToggle,
  onDeleted,
}: {
  draft: FlashcardDraft;
  checked: boolean;
  onToggle: () => void;
  onDeleted: () => void;
}) {
  const p = usePalette();
  const patch = usePatchDraft();
  const remove = useDeleteDraft();
  const [edit, setEdit] = useState<{ front: string; back: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  async function close() {
    const dirty = edit && (edit.front !== draft.front || edit.back !== draft.back);
    if (dirty && !(await confirmDiscard())) return;
    setMenuOpen(false);
    setEdit(null);
    setErr(null);
  }

  async function del() {
    if (!(await confirmAction({ title: tr('Xoá thẻ này?'), confirmLabel: tr('Xoá') }))) return;
    setMenuOpen(false);
    remove.mutate(draft.id, {
      onSuccess: onDeleted,
      onError: (x) => setErr(errorText(x, tr('Không xoá được thẻ, vui lòng thử lại.'))),
    });
  }

  async function save() {
    if (!edit) return;
    const e = sideError(edit.front, edit.back);
    if (e) return setErr(e);
    await patch
      .mutateAsync({ id: draft.id, front: edit.front.trim(), back: edit.back.trim() })
      .then(() => {
        setMenuOpen(false);
        setEdit(null);
        setErr(null);
      })
      .catch((x) => setErr(errorText(x, tr('Không lưu được thẻ, vui lòng thử lại.'))));
  }

  return (
    <View style={{ padding: space.md, gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked }}
          accessibilityLabel={tr('Chọn thẻ {0}', draft.front)}
          onPress={onToggle}
          style={styles.pick}
        >
          <View
            style={[
              styles.box,
              checked
                ? { backgroundColor: p.primary, borderColor: p.primary }
                : { borderColor: p.lineStrong },
            ]}
          >
            {checked && <Icon name="check" size={14} color={p.primaryFg} />}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="smallStrong">{draft.front}</Txt>
            <Txt variant="small" tone="subtle">
              {draft.back}
            </Txt>
            {draft.sourceQuote ? (
              <Txt variant="caption" tone="subtle" numberOfLines={3}>
                {tr('Nguồn: “{0}”', draft.sourceQuote)}
              </Txt>
            ) : null}
          </View>
        </Pressable>
        <IconButton
          icon="more"
          label={tr('Tuỳ chọn thẻ {0}', draft.front)}
          onPress={() => {
            setErr(null);
            setMenuOpen(true);
          }}
        />
      </View>
      {err && !menuOpen && <InlineError>{err}</InlineError>}
      {/* Một bảng đổi nội dung: iOS không mở được bảng thứ hai khi bảng đầu đang đóng. */}
      <Sheet open={menuOpen} onClose={() => void close()} title={edit ? tr('Sửa thẻ') : undefined}>
        {edit ? (
          <>
            <Field
              label={tr('Mặt trước')}
              value={edit.front}
              onChangeText={(front) => {
                setEdit({ ...edit, front });
                setErr(null);
              }}
              multiline
              hint={counter(edit.front, CARD_LIMITS.front)}
            />
            <Field
              label={tr('Mặt sau')}
              value={edit.back}
              onChangeText={(back) => {
                setEdit({ ...edit, back });
                setErr(null);
              }}
              multiline
              hint={counter(edit.back, CARD_LIMITS.back)}
            />
            {err && <InlineError>{err}</InlineError>}
            <Button
              label={tr('Lưu thẻ')}
              fullWidth
              loading={patch.isPending}
              onPress={() => void save()}
            />
          </>
        ) : (
          <>
            <MenuGroup>
              <MenuItem
                icon="edit"
                label={tr('Chỉnh sửa')}
                onPress={() => setEdit({ front: draft.front, back: draft.back })}
              />
              <MenuItem
                icon="flag"
                label={tr('Báo cáo')}
                onPress={() => {
                  setMenuOpen(false);
                  router.push(routes.report('CARD', draft.id));
                }}
              />
            </MenuGroup>
            <MenuGroup>
              <MenuItem
                icon="trash"
                label={tr('Xoá thẻ')}
                tone="bad"
                disabled={remove.isPending}
                onPress={() => void del()}
              />
            </MenuGroup>
          </>
        )}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  target: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  pick: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space.md },
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
