/* global jest */
// Unit tests have no live API. Keep application configuration explicit in tests too.
process.env.EXPO_PUBLIC_API_URL = 'https://api.test';

// Sentry là cổng ra ngoài (mã native, gửi mạng): test không bao giờ chạy bản thật.
jest.mock('@sentry/react-native', () => ({ init: jest.fn(), captureException: jest.fn(), nativeCrash: jest.fn() }));

// Kho và âm thanh native: test dùng bản giả ở ranh giới, không chạm mã native.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({ seekTo: jest.fn(async () => undefined), play: jest.fn() })),
  setAudioModeAsync: jest.fn(async () => undefined),
}));
