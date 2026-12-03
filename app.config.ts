import type { ConfigContext, ExpoConfig } from 'expo/config';

// All environment-specific values come from env vars (see .env.example).
// Never inline keys or secrets in this file.
const APP_ENV = process.env.APP_ENV ?? 'development';
const ANDROID_PACKAGE = process.env.ANDROID_PACKAGE ?? 'com.shireenaqeel.ourlittleworld';

const nameSuffix = APP_ENV === 'production' ? '' : APP_ENV === 'preview' ? ' (Preview)' : ' (Dev)';
const packageSuffix = APP_ENV === 'production' ? '' : `.${APP_ENV}`;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: `Our Little World${nameSuffix}`,
  slug: 'our-little-world',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'ourlittleworld',
  userInterfaceStyle: 'automatic',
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
    eas: process.env.EAS_PROJECT_ID ? { projectId: process.env.EAS_PROJECT_ID } : undefined,
  },
});
