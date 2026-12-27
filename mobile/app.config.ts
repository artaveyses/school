import type { ExpoConfig } from 'expo/config';

const config = {
  name: 'Школьный штаб',
  slug: 'school-headquarters',
  version: '1.0.0',
  runtimeVersion: { policy: 'fingerprint' },
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  plugins: ['expo-router', 'expo-secure-store'],
  ios: { bundleIdentifier: 'ru.schoolheadquarters.app', supportsTablet: false },
  android: { package: 'ru.schoolheadquarters.app' },
  splash: { image: './assets/splash.png', imageWidth: 240, resizeMode: 'contain', backgroundColor: '#F5F6FA' },
} as ExpoConfig;
export default config;
