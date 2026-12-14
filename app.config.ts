import type { ExpoConfig } from 'expo/config';

export default ({ config }: { config: ExpoConfig }) => ({
  ...config,
  name: 'Chazarah Tracker',
  slug: 'chazarah-tracker',
  owner: 'zacg1234',
  scheme: 'chazarahtracker',
  userInterfaceStyle: 'light',
  backgroundColor: '#f4f6fa',
  icon: './assets/images/Chazarah_Tracker_Logo_Simple.png',
  ios: {
    ...(config.ios || {}),
    bundleIdentifier: 'com.zacg1234.chazarahtracker',
    supportsTablet: true,
    infoPlist: {
      ...((config.ios as any)?.infoPlist || {}),
      NSSupportsLiveActivities: true, // lock-screen stopwatch
    },
  },
  android: {
    ...(config.android || {}),
    package: 'com.zacg1234.chazarahtracker',
    // Firebase, needed for Android push notifications. EAS builds get the file from the GOOGLE_SERVICES_JSON file variable
    // (it holds an API key, so it is not committed); local runs use the git-ignored copy in the project root.
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
    adaptiveIcon: {
      foregroundImage: './assets/images/Chazarah_Tracker_Logo_Simple.png'
    },
    edgeToEdgeEnabled: true,
    predictiveBackGestureEnabled: false,
  },
  web: {
    ...(config.web || {}),
    output: 'static',
    favicon: './assets/images/Chazarah_Tracker_Favicon.png',
  },
  extra: {
    ...(config.extra || {}),
    router: {},
    eas: {
      projectId: '70d8dbbd-2779-473f-86d5-f8a8ed1bed33',
    },
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  },
  plugins: [
    'expo-router',
    'expo-web-browser',
    './plugins/withNotificationIcon', // listed before expo-notifications on purpose: plugins edit the manifest in reverse order, and this one has to run last
    [
      'expo-notifications',
      {
        color: '#D32F2F', // red accent for the icon badge and app name on Android (the icon: plugins/withNotificationIcon.js)
      },
    ],
    '@bacons/apple-targets',
    './plugins/withStopwatchIntent',
    [
      'expo-build-properties',
      {
        android: {
          // Play wants release builds shrunk and obfuscated (DEX optimization)
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
          extraProguardRules: '-keep class expo.modules.stopwatchnotification.** { *; }',
        },
      },
    ],
    [
      'expo-splash-screen',
      {
        image: './assets/images/Chazarah_Tracker_Logo_Simple.png',
        resizeMode: 'contain'
      },
    ],
  ],
});