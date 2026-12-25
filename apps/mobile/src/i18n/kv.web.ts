/** Bản web dùng `localStorage`: `expo-sqlite` kéo cả wasm vào bundle. Lúc dựng tĩnh thì chưa có kho. */
export const kv = {
  get: (key: string): string | null => globalThis.localStorage?.getItem(key) ?? null,
  set: (key: string, value: string): void => globalThis.localStorage?.setItem(key, value),
};
