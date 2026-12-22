import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthStore } from "../../stores/authStore";
import { signInWithGoogle } from "../lib/googleAuth";
import { routeForRole } from "../lib/navigation";

export default function Landing() {
  const router = useRouter();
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

    // Only provisioned accounts (created by an admin) may sign in with Google.
    // A brand-new Google user gets a blank profile from the DB trigger and must
    // link from Settings after signing in with their student number.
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

    router.replace(routeForRole(role));
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.content}>
        <Image
          source={require("./assets/logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />

        <Text style={styles.subtitle}>Sign in to get started</Text>

        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => router.push("/role")}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryButtonText}>Sign In</Text>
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
              <ActivityIndicator size="small" color="#305CDE" />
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
          <Text style={styles.subtitle}>
            By continuing, you agree to our Terms of Service and Privacy Policy.
          </Text>

          {error && <Text style={styles.errorText}>{error}</Text>}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9F9FF" },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  logo: { width: 215, height: 200, marginTop: 345 },
  googlelogo: {
    width: 25,
    height: 25,
  },
  subtitle: {
    color: "#6B7280",
    fontSize: 16,
    fontWeight: "500",
    textAlign: "center",
    marginTop: 8,
    marginBottom: 235,
  },
  actions: { width: "100%", gap: 12, alignItems: "center" },
  primaryButton: {
    backgroundColor: "#305CDE",
    borderRadius: 50,
    paddingVertical: 12,
    alignItems: "center",
    width: 300,
  },
  primaryButtonText: { color: "#FFFFFF", fontSize: 18, fontWeight: "800" },
  googleButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderRadius: 50,
    borderWidth: 1,
    borderColor: "#D8E3FB",
    paddingVertical: 12,
    width: 300,
  },
  googleButtonText: { fontSize: 18, fontWeight: "800", color: "#17181C" },
  buttonDisabled: { opacity: 0.5 },
  errorText: {
    color: "#F2816B",
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 4,
  },
});
