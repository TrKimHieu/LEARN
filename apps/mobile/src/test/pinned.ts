import { FlatList, ScrollView } from 'react-native';
import type { ReactTestInstance, ReactTestRenderer } from 'react-test-renderer';

const byLabel = (label: string) => (n: ReactTestInstance) =>
  n.props.accessibilityLabel === label && typeof n.props.onPress === 'function';

/** Nút nằm trên màn và ở ngoài mọi vùng cuộn, tức là ghim dưới đáy, trong tầm ngón cái. */
export function isPinned(r: ReactTestRenderer, label: string): boolean {
  const scrolls = [...r.root.findAllByType(ScrollView), ...r.root.findAllByType(FlatList)];
  return (
    r.root.findAll(byLabel(label)).length > 0 &&
    scrolls.every((s) => s.findAll(byLabel(label)).length === 0)
  );
}
