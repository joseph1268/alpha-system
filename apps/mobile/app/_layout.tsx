import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { AuthProvider } from '@/lib/auth';
import { colors, fonts } from '@/lib/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded] = useFonts({ BarlowCondensed_600SemiBold, BarlowCondensed_700Bold, Inter_400Regular, Inter_500Medium, Inter_600SemiBold });
  useEffect(() => { if (loaded) void SplashScreen.hideAsync(); }, [loaded]);
  if (!loaded) return null;

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.graphite },
            headerTintColor: colors.ice,
            headerTitleStyle: { fontFamily: fonts.displaySemi, fontSize: 20 },
            contentStyle: { backgroundColor: colors.abyss },
            headerBackButtonDisplayMode: 'minimal',
            headerShadowVisible: false,
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="primeiro-acesso" options={{ title: 'Primeiro acesso', headerBackVisible: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="avaliacao/[id]" options={{ title: 'Avaliação' }} />
          <Stack.Screen name="lancar/[memberId]" options={{ title: 'Lançar avaliação' }} />
          <Stack.Screen name="evento/[id]" options={{ title: 'Evento' }} />
          <Stack.Screen name="integrante/[id]" options={{ title: 'Integrante' }} />
          <Stack.Screen name="integrantes" options={{ title: 'Integrantes' }} />
          <Stack.Screen name="missoes" options={{ title: 'Missões' }} />
          <Stack.Screen name="mural" options={{ title: 'Mural' }} />
          <Stack.Screen name="conquistas" options={{ title: 'Conquistas' }} />
          <Stack.Screen name="notificacoes" options={{ title: 'Notificações' }} />
          <Stack.Screen name="conta" options={{ title: 'Minha conta' }} />
        </Stack>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
