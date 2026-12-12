import { useFonts } from "expo-font";
import { Stack, usePathname } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "../src/auth";
import { loadGameData } from "../src/data/gameData";
import { recordOpen } from "../src/lib/activity";
import { preloadSounds } from "../src/lib/sound";
import { color, fontFiles } from "../src/theme";

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, error] = useFonts(fontFiles);

  // Unpack the game data shortly after start, so a game opens at once later.
  useEffect(() => {
    const timer = setTimeout(() => {
      void loadGameData().catch(() => {});
      preloadSounds();
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  // Count a game as opened when its screen shows (feeds the local statistics on Hesab).
  const pathname = usePathname();
  useEffect(() => {
    const game = /^\/play\/([a-z0-9]+)/.exec(pathname)?.[1];
    if (game) recordOpen(game);
  }, [pathname]);

  useEffect(() => {
    if (loaded || error) void SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: color.page },
            animation: "slide_from_right",
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="game/[key]" />
          {/* Sign-in / sign-up slides up over everything. */}
          <Stack.Screen name="auth" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
        </Stack>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
