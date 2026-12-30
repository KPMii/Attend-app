import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { updatePassword } from "../lib/passwordReset";
import { supabase } from "../lib/supabase";

import BackButton from "@/components/backButton";
import { useThemeColors, useThemedStyles } from "../lib/theme";
import ThemedIcon from "../components/themedIcon";

export default function ResetPassword() {
  const styles = useThemedStyles(baseStyles);
  const themeColors = useThemeColors();
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The recovery link signs the user in with a short-lived session; without it
  // there is nothing to update.
  useEffect(() => {
    let cancelled = false;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (cancelled) return;
        setHasSession(Boolean(data.session));
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const canSubmit =
    next.length >= 6 && next === confirm && !busy && hasSession && !done;

  const handleSubmit = async () => {
    if (next.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (next !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (!canSubmit) return;

    setBusy(true);
    setError(null);

    try {
      const result = await updatePassword(next);
      if (!result.success) {
        setError(result.message);
        return;
      }

      // Drop the recovery session so the next sign-in uses the new password.
      await supabase.auth.signOut().catch(() => undefined);

      setNext("");
      setConfirm("");
      setDone(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <BackButton fallbackHref="/faculty/login" style={styles.backButton} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={styles.title}>Reset Password</Text>
            <Text style={styles.subtitle}>
              {done
                ? "Your password has been updated"
                : "Choose a new password for your account"}
            </Text>
          </View>

          {checking ? (
            <View style={styles.form}>
              <ActivityIndicator size="large" color={themeColors.blueText} />
              <Text style={styles.stateText}>Checking your reset link…</Text>
            </View>
          ) : done ? (
            <View style={styles.form}>
              <Text style={styles.stateText}>
                You can now sign in with your new password.
              </Text>
              <TouchableOpacity
                style={styles.loginBtn}
                onPress={() => router.replace("/faculty/login")}
                activeOpacity={0.85}
              >
                <Text style={styles.loginBtnText}>Go to Sign In</Text>
              </TouchableOpacity>
            </View>
          ) : !hasSession ? (
            <View style={styles.form}>
              <Text style={styles.stateText}>
                This reset link is invalid or has expired. Request a new link
                and open it on this device.
              </Text>
              <TouchableOpacity
                style={styles.loginBtn}
                onPress={() => router.replace("/forgot-password")}
                activeOpacity={0.85}
              >
                <Text style={styles.loginBtnText}>Request a New Link</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.form}>
              <Text style={styles.label}>New Password</Text>
              <View style={styles.inputContainer}>
                <ThemedIcon
                  source={require("./assets/icons/keyLock.png")}
                  style={styles.inputIcon}
                  resizeMode="contain"
                />
                <TextInput
                  style={styles.inputWithIcon}
                  placeholder="Minimum 6 characters"
                  placeholderTextColor={themeColors.placeholder}
                  value={next}
                  onChangeText={setNext}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeButton}
                >
                  <ThemedIcon
                    source={require("./assets/icons/eye.png")}
                    style={styles.eyeIcon}
                    resizeMode="contain"
                  />
                </TouchableOpacity>
              </View>

              <Text style={styles.label}>Confirm New Password</Text>
              <View style={styles.inputContainer}>
                <ThemedIcon
                  source={require("./assets/icons/keyLock.png")}
                  style={styles.inputIcon}
                  resizeMode="contain"
                />
                <TextInput
                  style={styles.inputWithIcon}
                  placeholder="Re-enter new password"
                  placeholderTextColor={themeColors.placeholder}
                  value={confirm}
                  onChangeText={setConfirm}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              {confirm.length > 0 && next !== confirm && (
                <Text style={styles.fieldError}>Passwords do not match</Text>
              )}

              {error && <Text style={styles.errorText}>{error}</Text>}

              <TouchableOpacity
                style={[styles.loginBtn, !canSubmit && styles.loginBtnDisabled]}
                onPress={handleSubmit}
                disabled={!canSubmit}
                activeOpacity={0.85}
              >
                <Text style={styles.loginBtnText}>
                  {busy ? "Updating..." : "Update Password"}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9F9FF" },
  backButton: {
    position: "absolute",
    top: 16,
    left: 16,
    zIndex: 1,
    marginTop: 64,
    marginLeft: 16,
  },
  flex: { flex: 1 },
  content: { flex: 1, justifyContent: "center", paddingHorizontal: 24 },
  header: { marginBottom: 32, gap: 4 },
  title: {
    color: "#111C2D",
    fontSize: 24,
    fontWeight: "bold",
    letterSpacing: -0.5,
    textAlign: "center",
  },
  subtitle: {
    color: "#6B7280",
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  form: {
    gap: 8,
    padding: 20,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    borderColor: "#D8E3FB",
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  stateText: {
    color: "#434654",
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 8,
  },
  label: {
    color: "#434654",
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.5,
    marginTop: 12,
    textTransform: "uppercase",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  inputIcon: { width: 20, height: 20, marginRight: 10 },
  inputWithIcon: {
    flex: 1,
    paddingVertical: 14,
    color: "#6B7280",
    fontSize: 15,
  },
  eyeButton: { padding: 5 },
  eyeIcon: { width: 20, height: 20 },
  fieldError: {
    color: "#F2816B",
    fontSize: 12,
    marginTop: 4,
  },
  errorText: {
    color: "#F2816B",
    fontSize: 13,
    marginTop: 12,
    textAlign: "center",
  },
  loginBtn: {
    backgroundColor: "#305CDE",
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 24,
  },
  loginBtnDisabled: { opacity: 0.35 },
  loginBtnText: { color: "#FFFFFF", fontSize: 20, fontWeight: "800" },
});
