// Per-weight imports keep unused font files out of the bundle.
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { SpaceGrotesk_600SemiBold } from '@expo-google-fonts/space-grotesk/600SemiBold';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { queryClient } from '@/api/queryClient';
import { sessionStore, useSession } from '@/auth/sessionStore';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });
  const [isRestored, setIsRestored] = useState(false);

  useEffect(() => {
    void sessionStore.restore().finally(() => setIsRestored(true));
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>{fontsLoaded && isRestored && <RootNavigator />}</ThemeProvider>
    </QueryClientProvider>
  );
}

/** Auth gate: only the screens matching the session are reachable; expo-router redirects between them. */
function RootNavigator() {
  const isSignedIn = useSession() !== null;
  const { colors, scheme } = useTheme();

  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);

  // The next person to sign in must never see the previous one's data.
  useEffect(() => {
    if (!isSignedIn) queryClient.clear();
  }, [isSignedIn]);

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ground } }}>
        <Stack.Protected guard={isSignedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="cleaning/[scanId]" />
        </Stack.Protected>
        <Stack.Protected guard={!isSignedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
