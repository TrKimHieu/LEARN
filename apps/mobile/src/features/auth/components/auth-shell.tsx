import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from '@/lib/insets';
import { useKeyboardOpen } from '@/components/keyboard-frame';
import { LogoMark } from '@/components/mascot';
import { Icon, InlineError, Txt } from '@/components/ui';
import { ActionBar } from '@/features/exercises/components/action-bar';
import { authModeFor } from '@/features/navigation/screen-modes';
import { contentWidth, useLayout } from '@/theme/layout';
import { usePalette } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { languageName, tr } from '@/i18n';
import { routes } from '@/lib/routes';

/**
 * Khung chung của các màn đăng nhập/đăng ký/quên mật khẩu. `action`: nút chính, ghim dưới đáy nên
 * luôn nằm ngay trên bàn phím. `links`: lối sang màn khác, đứng sát trên nút chính.
 */
export function AuthShell({
  title,
  description,
  children,
  action,
  error,
  links,
}: {
  title: string;
  description?: string;
  children?: React.ReactNode;
  action: React.ReactNode;
  /** Lỗi máy chủ trả về, hiện sát trên nút chính để bàn phím không che. */
  error?: string | null;
  links?: React.ReactNode;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const split = authModeFor(layout) === 'split';
  // Đang gõ thì nhường chỗ của logo cho ô nhập, để lời nhắc dưới ô không bị nút chính che.
  const typing = useKeyboardOpen();
  return (
    <View style={{ flex: 1, backgroundColor: p.app }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + (split ? space.lg : space.xxl),
            paddingBottom: space.sm,
            paddingLeft: insets.left + layout.gutter,
            paddingRight: insets.right + layout.gutter,
          },
        ]}
      >
        <View style={[styles.column, split && styles.split]}>
          {(split || !typing) && (
            <View style={[styles.pane, split && styles.paneSplit]}>
              <View style={styles.brand}>
                <LogoMark size={32} />
                <Txt variant="heading" style={{ letterSpacing: 1.5, flex: 1 }}>
                  LEARN
                </Txt>
                <Pressable
                  onPress={() => router.push(routes.language)}
                  accessibilityRole="button"
                  accessibilityLabel={`${tr('Ngôn ngữ')}, ${languageName}`}
                  style={styles.language}
                >
                  <Icon name="globe" size={20} color={p.fg} />
                  <Txt variant="smallStrong">{languageName}</Txt>
                </Pressable>
              </View>
              {split && <TitleBlock title={title} description={description} />}
            </View>
          )}
          <View style={[styles.pane, split ? styles.paneSplit : { flexGrow: 1 }]}>
            {!split && <TitleBlock title={title} description={description} />}
            {children}
            {links && <View style={styles.links}>{links}</View>}
          </View>
        </View>
      </ScrollView>
      <ActionBar>
        <View style={{ flex: 1, gap: space.md }}>
          {error ? <InlineError>{error}</InlineError> : null}
          {action}
        </View>
      </ActionBar>
    </View>
  );
}

function TitleBlock({ title, description }: { title: string; description?: string }) {
  return (
    <View style={{ gap: space.xs }}>
      <Txt variant="title" accessibilityRole="header">
        {title}
      </Txt>
      {description ? (
        <Txt variant="small" tone="subtle">
          {description}
        </Txt>
      ) : null}
    </View>
  );
}

/** Lối phụ dạng chữ, cả hàng bấm được (cao 44). Không có `onPress` thì chỉ là chữ. */
export function AuthLink({
  lead,
  label,
  onPress,
}: {
  lead?: string;
  label: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'link' : 'text'}
      accessibilityLabel={label}
      accessibilityHint={lead}
      style={styles.link}
    >
      <Txt variant="small" tone="subtle" style={{ textAlign: 'center' }}>
        {lead ? `${lead} ` : ''}
        <Txt
          variant={onPress ? 'smallStrong' : 'small'}
          tone={onPress ? undefined : 'subtle'}
          style={onPress && { textDecorationLine: 'underline' }}
        >
          {label}
        </Txt>
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, alignItems: 'center' },
  column: { width: '100%', flexGrow: 1, maxWidth: contentWidth.narrow, gap: space.xl },
  split: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: contentWidth.narrow * 2,
    gap: space.xxl,
  },
  pane: { gap: space.xl },
  paneSplit: { flex: 1 },
  link: { minHeight: 44, justifyContent: 'center' },
  links: { marginTop: 'auto' },
  language: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space.xs },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
