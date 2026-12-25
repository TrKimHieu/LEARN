import Storage from 'expo-sqlite/kv-store';

/** Kho nhỏ đọc đồng bộ, vì ngôn ngữ phải biết trước khi dựng màn đầu tiên. */
export const kv = {
  get: (key: string): string | null => Storage.getItemSync(key),
  set: (key: string, value: string): void => Storage.setItemSync(key, value),
};
