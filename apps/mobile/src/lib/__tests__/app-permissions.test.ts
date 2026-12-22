import app from '../../../app.json';

// `false` ở bất kỳ plugin nào sẽ xoá quyền micro của cả app, kể cả của nhận dạng giọng nói.
it('không plugin nào chặn quyền micro của nhận dạng giọng nói', () => {
  const plugins = app.expo.plugins as unknown[];
  const options = plugins.flatMap((p) => (Array.isArray(p) ? [p[1] as Record<string, unknown>] : []));
  expect(options.filter((o) => o.microphonePermission === false)).toEqual([]);
  expect(app.expo.android.blockedPermissions).not.toContain('android.permission.RECORD_AUDIO');
});

// Play bắt khai báo foreground service kèm video; app không dùng nên manifest không được có.
it('gỡ foreground service Bluetooth không dùng tới', () => {
  expect(app.expo.android.blockedPermissions).toContain('android.permission.FOREGROUND_SERVICE_CONNECTED_DEVICE');
  expect(app.expo.plugins).toContain('./plugins/without-bluetooth-service');
});
