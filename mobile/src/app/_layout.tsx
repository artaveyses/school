import { Stack } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import { useSchoolStore } from '../store';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30_000 } } });

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    const restore = async () => {
      try {
        const token = await SecureStore.getItemAsync('school-headquarters-auth-token');
        if (token) {
          const state = useSchoolStore.getState();
          state.setSession(token, state.userName);
        }
      } finally { if (active) setReady(true); }
    };
    const unsubscribe = useSchoolStore.persist.onFinishHydration(() => { void restore(); });
    if (useSchoolStore.persist.hasHydrated()) void restore();
    return () => { active = false; unsubscribe(); };
  }, []);
  return <SafeAreaProvider><QueryClientProvider client={queryClient}>{ready ? <Stack screenOptions={{ headerShown: false }} /> : <View style={styles.loading}><ActivityIndicator /></View>}</QueryClientProvider></SafeAreaProvider>;
}

const styles = StyleSheet.create({ loading: { flex: 1, backgroundColor: '#F5F6FA', alignItems: 'center', justifyContent: 'center' } });
