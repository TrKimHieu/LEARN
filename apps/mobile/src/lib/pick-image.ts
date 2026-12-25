import * as ImagePicker from 'expo-image-picker';

/** Cạnh ảnh khoá và ảnh đại diện: đủ nét ở ô lớn nhất (96 dp) mà chỉ khoảng 10 KB, vừa để lưu cùng dữ liệu. */
const SIZE = 192;

/** Chọn ảnh vuông từ thư viện, thu nhỏ thành data URL. `null` khi người dùng huỷ. */
export async function pickSquareImage(): Promise<string | null> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  const uri = res.canceled ? undefined : res.assets?.[0]?.uri;
  if (!uri) return null;
  // Nạp khi cần: bản cài cũ chưa có module native này, import ở đầu file sẽ làm hỏng cả màn.
  const { ImageManipulator, SaveFormat } = await import('expo-image-manipulator');
  const image = await ImageManipulator.manipulate(uri).resize({ width: SIZE }).renderAsync();
  const out = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  return `data:image/jpeg;base64,${out.base64}`;
}
