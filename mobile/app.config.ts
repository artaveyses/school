import type { ExpoConfig } from 'expo/config';

const config = {
  name: 'Школьный штаб',
  owner: 'artaveys',
  slug: 'school-headquarters',
  version: '1.0.0',
  runtimeVersion: { policy: 'fingerprint' },
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  plugins: ['expo-router', 'expo-secure-store'],
  extra: { eas: { projectId: '0508d6d7-f905-4e95-bf34-9bf7950e3056' } },
  ios: {
    bundleIdentifier: 'ru.schoolheadquarters.app',
    supportsTablet: false,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: { package: 'ru.schoolheadquarters.app' },
  splash: { image: './assets/splash.png', imageWidth: 240, resizeMode: 'contain', backgroundColor: '#F5F6FA' },
} as ExpoConfig;
export default config;
