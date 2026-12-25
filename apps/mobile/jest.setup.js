/* global jest */
// Unit tests have no live API. Keep application configuration explicit in tests too.
process.env.EXPO_PUBLIC_API_URL = 'https://api.test';

// Sentry là cổng ra ngoài (mã native, gửi mạng): test không bao giờ chạy bản thật.
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  captureException: jest.fn(),
  nativeCrash: jest.fn(),
}));

// Kho và âm thanh native: test dùng bản giả ở ranh giới, không chạm mã native.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({ seekTo: jest.fn(async () => undefined), play: jest.fn() })),
  setAudioModeAsync: jest.fn(async () => undefined),
}));

// Cử chỉ và animation chạy trên luồng UI native: test dùng bản JS đi kèm thư viện.
require('react-native-gesture-handler/jestSetup');
jest.mock('react-native-worklets', () => require('react-native-worklets/lib/module/mock'));
require('react-native-reanimated').setUpTests();

// Lịch chạy nền là của hệ điều hành.
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));
jest.mock('expo-background-task', () => ({
  BackgroundTaskResult: { Success: 1, Failed: 2 },
  registerTaskAsync: jest.fn(async () => undefined),
  unregisterTaskAsync: jest.fn(async () => undefined),
}));

// Lựa chọn ngôn ngữ đọc đồng bộ từ kho native: test chạy bằng tiếng Việt, kho giữ trong bộ nhớ.
jest.mock('expo-sqlite/kv-store', () => {
  const store = new Map();
  return {
    __esModule: true,
    default: {
      getItemSync: (key) => store.get(key) ?? null,
      setItemSync: (key, value) => void store.set(key, value),
    },
  };
});

// Chiều xoay của iPhone cần module native: mặc định máy đang dọc.
jest.mock('expo-screen-orientation', () => ({
  Orientation: { PORTRAIT_UP: 1, LANDSCAPE_LEFT: 3, LANDSCAPE_RIGHT: 4 },
  getOrientationAsync: jest.fn(async () => 1),
  addOrientationChangeListener: jest.fn(() => ({ remove: () => undefined })),
}));
