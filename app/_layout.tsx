import 'react-native-gesture-handler';
import 'react-native-reanimated';
import { Stack, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { useFonts, Roboto_400Regular, Roboto_500Medium, Roboto_700Bold, Roboto_900Black } from '@expo-google-fonts/roboto';
import { ActivityIndicator, View } from 'react-native';
import { colors } from '@/theme/colors';
import { AuthProvider } from '@/contexts/AuthContext';

export default function RootLayout() {
  const router = useRouter();
  useEffect(() => {
    const openNotificationTarget = (response: Notifications.NotificationResponse) => {
      const data = response.notification.request.content.data as Record<string, unknown>;
      const matchId = typeof data.matchId === 'string' ? data.matchId : undefined;
      if (matchId) {
        router.push((`/match-result/${matchId}`) as any);
      } else {
        router.push('/(tabs)' as any);
      }
    };

    const subscription = Notifications.addNotificationResponseReceivedListener(openNotificationTarget);
    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) openNotificationTarget(response);
    }).catch(() => undefined);

    return () => subscription.remove();
  }, [router]);
  const [fontsLoaded] = useFonts({ Roboto_400Regular, Roboto_500Medium, Roboto_700Bold, Roboto_900Black });
  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.primary} /></View>;
  return <AuthProvider>
    <StatusBar style="light" />
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background }, animation: 'fade' }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen name="join" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="result-demo" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="match-result/[id]" options={{ animation: "fade" }} />
      <Stack.Screen name="game-admin" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
      <Stack.Screen name="admin-members" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
    </Stack>
  </AuthProvider>;
}
