import { startTesting, testingAvailable, isTesting } from '../testing-mode';

jest.mock('../config', () => ({
  config: { apiUrl: 'https://api.test', environment: 'production' },
}));

it('bản production không mở được Testing dù có đường gọi tới startTesting', () => {
  expect(testingAvailable()).toBe(false);
  expect(() => startTesting()).toThrow();
  expect(isTesting()).toBe(false);
});
