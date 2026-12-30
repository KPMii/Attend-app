import { Stack } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useAuthStore } from "../../../stores/authStore";
import { useThemeColors } from "../../lib/theme";

export default function StudentLayout() {
  const loading = useAuthStore((s) => s.loading);
  const themeColors = useThemeColors();

  // Show a loading spinner while the auth store is hydrating
  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: themeColors.bg,
          justifyContent: "center",
        }}
      >
        <ActivityIndicator size="large" color={themeColors.blueText} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        animationDuration: 300,
      }}
    />
  );
}
