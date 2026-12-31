import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuthStore } from "../../stores/authStore";
import { signInWithGoogle } from "../lib/googleAuth";
import { routeForRole } from "../lib/navigation";
import { useNavigationLock } from "../lib/useNavigationLock";
import {
  colors,
  font,
  useStatusBarStyle,
  useThemeColors,
  useThemedStyles,
  useUi,
} from "../lib/theme";

export default function Landing() {
  const styles = useThemedStyles(baseStyles);
  const ui = useUi();
  const themeColors = useThemeColors();
  const statusBarStyle = useStatusBarStyle();
  const { width } = useWindowDimensions();
  const logoWidth = Math.min(width * 0.52, 200);
  const logoHeight = logoWidth * 0.95;
  const { push, replace, isLocked } = useNavigationLock();
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setError(null);

    const result = await signInWithGoogle();
    if (!result.success) {
      if (!result.cancelled) setError(result.message);
      setGoogleLoading(false);
      return;
    }

    // Wait for the auth store to load the profile so we know the role.
    await useAuthStore.getState().hydrate();
    const { role, schoolId, studentNumber } = useAuthStore.getState();
    const isStudentRole =
      role === "student" || role === "student_council_officer";
    const isProvisioned =
      Boolean(role) &&
      Boolean(schoolId) &&
      (!isStudentRole || Boolean(studentNumber));

    if (!isProvisioned) {
      await useAuthStore.getState().logout();
      setError(
        "We couldn't find an Attend account linked to that Google account. Sign in with your student number first, then link Google in Settings.",
      );
      setGoogleLoading(false);
      return;
    }

    setGoogleLoading(false);

    replace(routeForRole(role));
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={statusBarStyle} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <Image
            source={require("./assets/logo.png")}
            style={{ width: logoWidth, height: logoHeight }}
            resizeMode="contain"
          />
          <Text style={styles.subtitle}>Sign in to get started</Text>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={ui.button}
            onPress={() => push("/role")}
            disabled={isLocked}
            activeOpacity={0.85}
          >
            <Text style={ui.buttonText}>Sign In</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.googleButton,
              googleLoading && styles.buttonDisabled,
            ]}
            onPress={handleGoogleSignIn}
            disabled={googleLoading}
            activeOpacity={0.85}
          >
            {googleLoading ? (
              <ActivityIndicator size="small" color={themeColors.blueText} />
            ) : (
              <Image
                style={styles.googlelogo}
                source={require("./assets/icons/google-icon.png")}
                resizeMode="contain"
              />
            )}
            <Text style={styles.googleButtonText}>
              {googleLoading ? "Signing in..." : "Continue with Google"}
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.legal}>
          By continuing, you agree to our Terms of Service and Privacy Policy.
        </Text>

        {error && <Text style={styles.errorText}>{error}</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 32,
    gap: 20,
  },
  hero: {
    alignItems: "center",
    gap: 8,
  },
  subtitle: {
    color: colors.mutedLight,
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
    fontFamily: font,
  },
  actions: {
    width: "100%",
    maxWidth: 320,
    gap: 12,
  },
  googleButton: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: colors.card,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
  },
  googlelogo: {
    width: 22,
    height: 22,
  },
  googleButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.ink,
    fontFamily: font,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  legal: {
    maxWidth: 320,
    color: colors.mutedLight,
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
    fontFamily: font,
  },
  errorText: {
    maxWidth: 320,
    color: colors.red,
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    fontFamily: font,
  },
});
