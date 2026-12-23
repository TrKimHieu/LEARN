/* global jest */
// Unit tests have no live API. Keep application configuration explicit in tests too.
process.env.EXPO_PUBLIC_API_URL = 'https://api.test';

// Sentry là cổng ra ngoài (mã native, gửi mạng): test không bao giờ chạy bản thật.
jest.mock('@sentry/react-native', () => ({ init: jest.fn(), captureException: jest.fn(), nativeCrash: jest.fn() }));
