const { withAndroidManifest } = require('expo/config-plugins');

/**
 * munim-bluetooth khai sẵn foreground service `connectedDevice` mà app không bao giờ khởi chạy.
 * Google Play bắt khai báo kèm video cho loại quyền này, nên gỡ service khỏi manifest đã gộp.
 * Quyền đi kèm chặn bằng `android.blockedPermissions` trong app.json.
 */
const SERVICE = 'com.munimbluetooth.MunimBluetoothBackgroundService';

module.exports = (config) =>
  withAndroidManifest(config, (mod) => {
    const { manifest } = mod.modResults;
    manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    const application = manifest.application[0];
    application.service = [
      ...(application.service ?? []).filter((s) => s.$['android:name'] !== SERVICE),
      { $: { 'android:name': SERVICE, 'tools:node': 'remove' } },
    ];
    return mod;
  });
