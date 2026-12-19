import type { ConfigContext, ExpoConfig } from 'expo/config';

// All environment-specific values come from env vars (see .env.example).
// Never inline keys or secrets in this file.
const APP_ENV = process.env.APP_ENV ?? 'development';
const ANDROID_PACKAGE = process.env.ANDROID_PACKAGE ?? 'com.shireenaqeel.ourlittleworld';
const IOS_BUNDLE_ID = process.env.IOS_BUNDLE_ID ?? 'com.shireenaqeel.ourlittleworld';
// Expo project the native builds belong to. Identifiers only, not secrets.
const EAS_OWNER = process.env.EAS_OWNER ?? 'shireenansari';
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID ?? '29108c84-7d2d-45d2-880c-081b854af651';

const nameSuffix = APP_ENV === 'production' ? '' : APP_ENV === 'preview' ? ' (Preview)' : ' (Dev)';
const packageSuffix = APP_ENV === 'production' ? '' : `.${APP_ENV}`;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: `Our Little World${nameSuffix}`,
  slug: 'our-little-world',
  owner: EAS_OWNER,
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'ourlittleworld',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: `${IOS_BUNDLE_ID}${packageSuffix}`,
    supportsTablet: false,
    config: { usesNonExemptEncryption: false },
  },
  android: {
    package: `${ANDROID_PACKAGE}${packageSuffix}`,
    predictiveBackGestureEnabled: false,
    adaptiveIcon: {
      foregroundImage: './assets/images/adaptive-icon.png',
      backgroundColor: '#F7F1E8',
    },
  },
  web: {
    output: 'single',
    favicon: './assets/images/favicon.png',
    bundler: 'metro',
    name: 'Our Little World',
    shortName: 'Our World',
    lang: 'en',
    themeColor: '#F7F1E8',
    backgroundColor: '#F7F1E8',
  },
  plugins: [
    'expo-router',
    'expo-font',
    'expo-secure-store',
    ['expo-notifications', { color: '#8E4E5E' }],
    [
      'expo-image-picker',
      {
        photosPermission:
          'Our Little World uses your photos so you can add them to your memories and profile.',
        cameraPermission:
          'Our Little World uses the camera so you can take photos for your memories and profile.',
        microphonePermission: false,
      },
    ],
    [
      'react-native-android-widget',
      {
        widgets: [
          {
            name: 'Us',
            label: 'Our Little World',
            description: 'How your partner is doing, little notes and the question of the day',
            minWidth: '250dp',
            minHeight: '110dp',
            targetCellWidth: 4,
            targetCellHeight: 2,
            maxResizeWidth: '480dp',
            maxResizeHeight: '280dp',
            resizeMode: 'horizontal|vertical',
            // Android refreshes at most every 30 minutes; the app redraws it sooner when open.
            updatePeriodMillis: 1800000,
            previewImage: './assets/images/widget-preview.png',
          },
        ],
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#F7F1E8',
        image: './assets/images/splash-icon.png',
        imageWidth: 160,
        dark: { backgroundColor: '#1D1916', image: './assets/images/splash-icon.png' },
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    appEnv: APP_ENV,
    eas: { projectId: EAS_PROJECT_ID },
  },
});
