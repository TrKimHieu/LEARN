// Cấu hình mặc định của Expo, thêm mã định danh để Sentry ghép đúng source map với bản build.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
