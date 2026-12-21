import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { patchMeSchema } from '@/contracts';
import { Badge, Button, Card, Field, IconButton, Txt } from '@/components/ui';
import { errorText } from '@/lib/api-client';
import { humanizeCode } from '@/lib/format';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { useAuth } from '../auth-context';

/** Nhãn tiếng Việt cho enum của API — không đổ mã máy ra màn hình (NN/g H2). */
const ROLE_LABEL: Record<string, string> = { LEARNER: 'Người học', ADMIN: 'Quản trị viên' };

/** Hồ sơ người dùng đang đăng nhập, đổi tên hiển thị. */
export function ProfileCard() {
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);

  return (
    <Card style={{ gap: space.lg }}>
      <View style={styles.profile}>
        <Avatar name={user?.displayName} />
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <Txt variant="heading" numberOfLines={1} style={{ flexShrink: 1 }}>
              {user?.displayName}
            </Txt>
            {!editing && <IconButton icon="edit" label="Đổi tên hiển thị" size={40} onPress={() => setEditing(true)} />}
          </View>
          <Txt variant="small" tone="subtle" numberOfLines={1}>
            {user?.email}
          </Txt>
          {user?.role && (
            <View style={{ marginTop: 4 }}>
              <Badge label={ROLE_LABEL[user.role] ?? humanizeCode(user.role)} icon={user.role === 'ADMIN' ? 'shield' : 'user'} />
            </View>
          )}
        </View>
      </View>
      {editing && <NameForm initial={user?.displayName ?? ''} onDone={() => setEditing(false)} />}
    </Card>
  );
}

/** Tên hiển thị: bạn học và người được chia sẻ khoá học thấy tên này. */
function NameForm({ initial, onDone }: { initial: string; onDone: () => void }) {
  const { updateProfile } = useAuth();
  const [name, setName] = useState(initial);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function save() {
    const parsed = patchMeSchema.safeParse({ displayName: name.trim() });
    if (!parsed.success) {
      setError('Tên hiển thị từ 2 đến 100 ký tự.');
      return;
    }
    setSaving(true);
    try {
      await updateProfile(parsed.data);
      onDone();
    } catch (err) {
      setError(errorText(err, 'Không đổi được tên, vui lòng thử lại.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={{ gap: space.sm }}>
      <Field
        label="Tên hiển thị"
        value={name}
        onChangeText={(t) => {
          setName(t);
          setError(undefined);
        }}
        maxLength={100}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={() => void save()}
        error={error}
      />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button label="Lưu" size="sm" loading={saving} disabled={name.trim() === initial} onPress={() => void save()} />
        <Button label="Huỷ" size="sm" variant="ghost" onPress={onDone} />
      </View>
    </View>
  );
}

function Avatar({ name }: { name?: string }) {
  const p = usePalette();
  const initial = (name?.trim().split(/\s+/).pop() ?? '?').charAt(0).toUpperCase();
  return (
    <View style={[styles.avatar, { backgroundColor: p.primary }]}>
      <Txt variant="title" tone="inverse">
        {initial}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
