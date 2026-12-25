import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { patchMeSchema } from '@/contracts';
import {
  Badge,
  Button,
  Card,
  Field,
  Icon,
  IconButton,
  InlineError,
  MenuGroup,
  MenuItem,
  Sheet,
  SHEET_CLOSE_MS,
  Txt,
} from '@/components/ui';
import { errorText } from '@/lib/api-client';
import { pickSquareImage } from '@/lib/pick-image';
import { usePalette } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';
import { useAuth } from '../auth-context';

/** Hồ sơ người dùng đang đăng nhập, đổi ảnh và tên hiển thị. */
export function ProfileCard() {
  const p = usePalette();
  const { user, updateProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const image = user?.avatarImage;

  async function save(avatarImage: string | null) {
    setSaving(true);
    try {
      await updateProfile({ avatarImage });
    } catch (err) {
      setError(errorText(err, 'Không đổi được ảnh, vui lòng thử lại.'));
    } finally {
      setSaving(false);
    }
  }
  async function pick() {
    setError(undefined);
    let next: string | null;
    try {
      next = await pickSquareImage();
    } catch {
      setError('Không đọc được ảnh này, vui lòng chọn ảnh khác.');
      return;
    }
    if (next) await save(next);
  }

  return (
    <Card style={{ gap: space.lg }}>
      <View style={styles.profile}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Đổi ảnh đại diện"
          accessibilityState={{ busy: saving, disabled: saving }}
          disabled={saving}
          onPress={() => (image ? setMenuOpen(true) : pick())}
          style={{ opacity: saving ? 0.5 : 1 }}
        >
          <Avatar name={user?.displayName} image={image} />
          <View style={[styles.camera, { backgroundColor: p.panel, borderColor: p.line }]}>
            <Icon name="camera" size={14} color={p.fg} />
          </View>
        </Pressable>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <Txt variant="heading" numberOfLines={1} style={{ flexShrink: 1 }}>
              {user?.displayName}
            </Txt>
            {!editing && (
              <IconButton icon="edit" label="Đổi tên hiển thị" onPress={() => setEditing(true)} />
            )}
          </View>
          <Txt variant="small" tone="subtle" numberOfLines={1}>
            {user?.email}
          </Txt>
          {user?.role === 'ADMIN' && (
            <View style={{ marginTop: 4 }}>
              <Badge label="Quản trị viên" icon="shield" />
            </View>
          )}
        </View>
      </View>
      {error && <InlineError>{error}</InlineError>}
      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)}>
        <MenuGroup>
          <MenuItem
            icon="image"
            label="Chọn ảnh khác"
            onPress={() => {
              setMenuOpen(false);
              setTimeout(() => void pick(), SHEET_CLOSE_MS);
            }}
          />
          <MenuItem
            icon="trash"
            label="Bỏ ảnh"
            tone="bad"
            onPress={() => {
              setMenuOpen(false);
              setError(undefined);
              void save(null);
            }}
          />
        </MenuGroup>
      </Sheet>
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
        <Button
          label="Lưu"
          size="sm"
          loading={saving}
          disabled={name.trim() === initial}
          onPress={() => void save()}
        />
        <Button label="Huỷ" size="sm" variant="ghost" onPress={onDone} />
      </View>
    </View>
  );
}

export function Avatar({ name, image }: { name?: string; image?: string | null }) {
  const p = usePalette();
  if (image)
    return <Image source={{ uri: image }} style={[styles.avatar, { backgroundColor: p.muted }]} />;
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
  camera: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
