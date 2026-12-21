import app from '../../../app.json';

// `false` ở bất kỳ plugin nào sẽ xoá quyền micro của cả app, kể cả của nhận dạng giọng nói.
it('không plugin nào chặn quyền micro của nhận dạng giọng nói', () => {
  const plugins = app.expo.plugins as unknown[];
  const options = plugins.flatMap((p) => (Array.isArray(p) ? [p[1] as Record<string, unknown>] : []));
  expect(options.filter((o) => o.microphonePermission === false)).toEqual([]);
  expect(app.expo.android.blockedPermissions).not.toContain('android.permission.RECORD_AUDIO');
});
