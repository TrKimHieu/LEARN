/**
 * Hồi quy: bấm "Bỏ thay đổi" mà hộp hỏi hiện lại mãi, không rời được màn. Chạy router thật vì lỗi
 * nằm ở chỗ chặn của router còn bật lúc gửi lại hành động lùi.
 */
import { act, render, screen, userEvent } from '@testing-library/react-native';
import { ExpoRoot, router, Stack, type Href } from 'expo-router';
import { inMemoryContext } from 'expo-router/build/testing-library/context-stubs';
import { Alert, Text } from 'react-native';
import { useUnsavedGuard } from '../use-unsaved';

let mockUrl = '';
jest.mock('expo-linking', () => ({
  ...jest.requireActual('expo-linking'),
  getLinkingURL: () => mockUrl,
  createURL: (path: string) => `learn://${path}`,
  addEventListener: () => ({ remove: () => undefined }),
}));

function Editor() {
  useUnsavedGuard(true);
  return <Text>Đang sửa</Text>;
}
const context = inMemoryContext({
  _layout: () => <Stack />,
  index: () => <Text onPress={() => router.push('/edit' as Href)}>Mở</Text>,
  edit: Editor,
});

/** Trả lời hộp hỏi như người dùng: bấm nút có nhãn `label`. */
const answer = (label: string) =>
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
    buttons?.find((b) => b.text === label)?.onPress?.();
  });

async function openEditor() {
  await render(<ExpoRoot context={context} />);
  await userEvent.press(screen.getByText('Mở'));
  expect(await screen.findByText('Đang sửa')).toBeOnTheScreen();
}
const back = () => act(async () => router.back());

afterEach(() => jest.restoreAllMocks());

it('chọn "Bỏ thay đổi": hỏi đúng một lần rồi rời màn', async () => {
  const alert = answer('Bỏ thay đổi');
  await openEditor();
  await back();
  expect(alert).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Đang sửa')).not.toBeOnTheScreen();
});

it('chọn "Ở lại": giữ nguyên màn, lần lùi sau vẫn hỏi', async () => {
  const alert = answer('Ở lại');
  await openEditor();
  await back();
  expect(screen.getByText('Đang sửa')).toBeOnTheScreen();
  await back();
  expect(alert).toHaveBeenCalledTimes(2);
});
