const { withAndroidManifest, AndroidConfig } = require('@expo/config-plugins');

// Push notifications (the Sunday "you're behind" reminder) use the same small icon as the stopwatch
// notification: the module's ic_stopwatch drawable. Keeping one icon means they can never drift apart.
const ICON = '@drawable/ic_stopwatch';

module.exports = function withNotificationIcon(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    for (const name of [
      'com.google.firebase.messaging.default_notification_icon', // shown when the app is closed (FCM)
      'expo.modules.notifications.default_notification_icon',    // shown when expo-notifications posts it
    ]) {
      AndroidConfig.Manifest.addMetaDataItemToMainApplication(app, name, ICON, 'resource');
    }
    return cfg;
  });
};
