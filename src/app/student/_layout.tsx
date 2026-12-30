import { Stack, usePathname, useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { ActivityIndicator, View } from "react-native";
import { useAuthStore } from "../../../stores/authStore";
import { useThemeColors } from "../../lib/theme";

export default function StudentLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const role = useAuthStore((s) => s.role);
  const loading = useAuthStore((s) => s.loading);
  const hasRedirected = useRef(false);
  const themeColors = useThemeColors();

  useEffect(() => {
    if (loading || hasRedirected.current) return;
    if (!role) return;

    // Student council officers are still students, so they may open their
    // personal QR code to have their own attendance scanned in class & events.
    const isStudentPassRoute =
      pathname === "/student/qrcode" || pathname === "/student/debug-scan";

    if (
      role !== "student" &&
      !(role === "student_council_officer" && isStudentPassRoute)
    ) {
      hasRedirected.current = true;
      if (role === "student_council_officer") {
        router.replace("/faculty/student-council");
      } else if (role === "admin") {
        router.replace("/admin");
      } else if (role === "faculty") {
        router.replace("/faculty");
      }
    }
  }, [role, loading, pathname]);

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
