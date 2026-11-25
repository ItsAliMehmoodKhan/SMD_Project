/** Root navigator: a Stack with no headers, wrapped in the GameProvider so every screen shares one game. */
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { GameProvider } from '@/state/GameContext';
import { colors } from '@/theme/colors';

export default function RootLayout() {
  return (
    <GameProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: colors.bgTop },
        }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="setup" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="game" options={{ gestureEnabled: false }} />
        <Stack.Screen name="history/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="history/[id]" options={{ animation: 'slide_from_right' }} />
      </Stack>
    </GameProvider>
  );
}
