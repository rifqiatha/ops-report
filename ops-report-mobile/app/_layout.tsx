import { ActivityIndicator, StatusBar, StyleSheet, Text, View } from 'react-native';
import React, { useCallback, useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useSession } from '../store/session';
import { COLORS } from '../constants/colors';

export default function RootLayout() {
  const router = useRouter();
  const authenticated = useSession((state) => state.authenticated);
  const checking = useSession((state) => state.checking);
  const pendingUrl = useSession((state) => state.pendingUrl);
  const setPendingUrl = useSession((state) => state.setPendingUrl);
  const check = useSession((state) => state.check);

  useEffect(() => {
    void check();
  }, [check]);

  const handleUrl = useCallback(
    ({ url }: { url: string }) => {
      const parsed = Linking.parse(url);
      const path = parsed.path?.replace(/^\/+/, '') ?? '';
      const destination = path ? `/${path}` : '/(tabs)';

      if (authenticated) router.push(destination);
      else setPendingUrl(destination);
    },
    [authenticated, router, setPendingUrl],
  );

  useEffect(() => {
    const subscription = Linking.addEventListener('url', handleUrl);
    void Linking.getInitialURL().then((url) => {
      if (url) handleUrl({ url });
    });
    return () => subscription.remove();
  }, [handleUrl]);

  useEffect(() => {
    if (authenticated && pendingUrl) {
      router.replace(pendingUrl);
      setPendingUrl(null);
    }
  }, [authenticated, pendingUrl, router, setPendingUrl]);

  if (checking) {
    return (
      <SafeAreaProvider>
        <View style={styles.loading}>
          <StatusBar barStyle="dark-content" />
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Memeriksa sesi…</Text>
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
        {!authenticated ? (
          <Stack.Screen name="login" />
        ) : (
          <>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="detail/[id]" />
          </>
        )}
      </Stack>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.textMuted,
    fontSize: 14,
  },
});
