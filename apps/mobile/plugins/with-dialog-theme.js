const {
  AndroidConfig,
  withAndroidColors,
  withAndroidColorsNight,
  withAndroidStyles,
} = require('expo/config-plugins');

const { assignColorValue } = AndroidConfig.Colors;
const { assignStylesValue, getAppThemeGroup } = AndroidConfig.Styles;

/**
 * Hộp thoại hệ thống của Android mặc định chữ xanh ngọc viết hoa. Đổi sang màu của app và chữ
 * thường để trông như bản iOS. Vẫn là hộp thoại hệ thống: trên iOS, hộp tự vẽ không mở được khi một
 * `Modal` khác đang mở.
 */
module.exports = (config) => {
  config = withAndroidColors(config, (mod) => {
    mod.modResults = assignColorValue(mod.modResults, { name: 'dialogAccent', value: '#2f66e8' });
    return mod;
  });
  config = withAndroidColorsNight(config, (mod) => {
    mod.modResults = assignColorValue(mod.modResults, { name: 'dialogAccent', value: '#8fb0ff' });
    return mod;
  });
  return withAndroidStyles(config, (mod) => {
    const set = (parent, name, value) => {
      mod.modResults = assignStylesValue(mod.modResults, { add: true, parent, name, value });
    };
    set(getAppThemeGroup(), 'alertDialogTheme', '@style/AppAlertDialog');
    const dialog = { name: 'AppAlertDialog', parent: 'ThemeOverlay.AppCompat.Dialog.Alert' };
    for (const which of ['Positive', 'Negative', 'Neutral'])
      set(dialog, `buttonBar${which}ButtonStyle`, '@style/AppAlertButton');
    set(dialog, 'colorAccent', '@color/dialogAccent');
    const button = {
      name: 'AppAlertButton',
      parent: 'Widget.AppCompat.Button.ButtonBar.AlertDialog',
    };
    set(button, 'android:textColor', '@color/dialogAccent');
    set(button, 'android:textAllCaps', 'false');
    set(button, 'textAllCaps', 'false');
    set(button, 'android:textSize', '16sp');
    return mod;
  });
};
