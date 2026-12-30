import NetInfo from "@react-native-community/netinfo";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/inter";
import { Stack } from "expo-router";
import * as SystemUI from "expo-system-ui";
import { useEffect } from "react";
import { AppState, StatusBar } from "react-native";
import { useAuthStore } from "../../stores/authStore";
import { useThemeStore } from "../../stores/themeStore";
import { syncPendingQueue } from "../lib/syncQueue";
import { useStatusBarStyle, useThemeColors } from "../lib/theme";

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

  const themeColors = useThemeColors();
  const statusBarStyle = useStatusBarStyle();

  useEffect(() => {
    useAuthStore.getState().hydrate();
    useThemeStore.getState().hydrate();
  }, []);

  // Paint the native root view so the gap behind screens matches the theme
  // (visible during push transitions and under the navigation bar).
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(themeColors.bg).catch(() => {});
  }, [themeColors.bg]);

  useEffect(() => {
    syncPendingQueue();

    const unsubscribe = NetInfo.addEventListener((state) => {
      if (state.isConnected) {
        console.log("[Network] Back online - retrying sync...");
        syncPendingQueue();
      }
    });

    return () => unsubscribe();
  }, []);

  // Also retry whenever the app returns to the foreground (e.g. after the
  // user turns Wi-Fi/data back on from Settings while the app is backgrounded).
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        syncPendingQueue();
      }
    });
    return () => subscription.remove();
  }, []);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <>
      {/* Screens render their own StatusBar and win over this one while
          mounted; this keeps the bar in sync everywhere else. */}
      <StatusBar barStyle={statusBarStyle} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "slide_from_right",
          animationDuration: 300,
          contentStyle: { backgroundColor: themeColors.bg },
        }}
      />
    </>
  );
}
