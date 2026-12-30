import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { requestPasswordReset } from "../lib/passwordReset";
import { checkRateLimit, recordAttempt } from "../lib/rateLimit";
import { useNavigationLock } from "../lib/useNavigationLock";
import { emailSchema } from "../lib/validation";

import BackButton from "@/components/backButton";
import { useThemeColors, useThemedStyles } from "../lib/theme";
import ThemedIcon from "../components/themedIcon";

export default function ForgotPassword() {
  const styles = useThemedStyles(baseStyles);
  const themeColors = useThemeColors();
  const router = useRouter();
  const { push, isLocked } = useNavigationLock();
  const { email: emailParam } = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(emailParam ?? "");
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isValidEmail = emailSchema.safeParse(email.trim()).success;
  const canSubmit = isValidEmail && !loading;

  const handleSubmit = async () => {
    const parsed = emailSchema.safeParse(email.trim());
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ?? "Enter a valid email address",
      );
      return;
    }

    // Rate limit: max 5 reset emails per minute per address
    const rateKey = `password_reset_${parsed.data.toLowerCase()}`;
    const { allowed, retryAfterMs } = await checkRateLimit(rateKey);
    if (!allowed) {
      const secs = Math.ceil(retryAfterMs / 1000);
      setError(`Too many attempts. Try again in ${secs}s.`);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await requestPasswordReset(parsed.data);
      if (!result.success) {
        setError(result.message);
        return;
      }

      await recordAttempt(rateKey);
      setSentTo(parsed.data);
    } finally {
      setLoading(false);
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
            <Text style={styles.title}>Forgot Password</Text>
            <Text style={styles.subtitle}>
              {sentTo
                ? "Check your inbox for the reset link"
                : "We'll email you a link to reset your password"}
            </Text>
          </View>

          {sentTo ? (
            <View style={styles.form}>
              <Text style={styles.sentText}>
                If an Attend account exists for{" "}
                <Text style={styles.sentEmail}>{sentTo}</Text>, we sent a link
                to reset your password. Open the link on this device to choose a
                new password.
              </Text>

              <TouchableOpacity
                style={styles.loginBtn}
                onPress={() => router.replace("/faculty/login")}
                activeOpacity={0.85}
              >
                <Text style={styles.loginBtnText}>Back to Sign In</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.linkButton}
                onPress={() => {
                  setSentTo(null);
                  setError(null);
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.linkText}>Use a different email</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.form}>
                <Text style={styles.label}>Email</Text>
                <View style={styles.inputContainer}>
                  <ThemedIcon
                    source={require("./assets/icons/mail.png")}
                    style={styles.inputIcon}
                    resizeMode="contain"
                  />
                  <TextInput
                    style={styles.inputWithIcon}
                    placeholder="you@school.edu"
                    placeholderTextColor={themeColors.placeholder}
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
                {error && <Text style={styles.errorText}>{error}</Text>}
                <TouchableOpacity
                  style={[
                    styles.loginBtn,
                    !canSubmit && styles.loginBtnDisabled,
                  ]}
                  onPress={handleSubmit}
                  disabled={!canSubmit}
                  activeOpacity={0.85}
                >
                  <Text style={styles.loginBtnText}>
                    {loading ? "Sending..." : "Send Reset Link"}
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.helperText}>
                Students sign in with their School ID
                {"\n"}
                Ask your administrator to reset your password.
              </Text>

              <TouchableOpacity
                style={styles.facultySignButton}
                onPress={() => push("/faculty/login")}
                disabled={isLocked}
              >
                <Text style={styles.facultySignText}>Back to Sign In</Text>
              </TouchableOpacity>
            </>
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
  errorText: {
    color: "#F2816B",
    fontSize: 13,
    marginTop: 12,
    textAlign: "center",
  },
  sentText: {
    color: "#434654",
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 8,
  },
  sentEmail: { color: "#111C2D", fontWeight: "700" },
  loginBtn: {
    backgroundColor: "#305CDE",
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 24,
  },
  loginBtnDisabled: { opacity: 0.35 },
  loginBtnText: { color: "#FFFFFF", fontSize: 20, fontWeight: "800" },
  linkButton: { alignItems: "center", marginTop: 14 },
  linkText: { color: "#0041C5", fontSize: 14, fontWeight: "600" },
  helperText: {
    color: "#6B7280",
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 16,
  },
  facultySignButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 20,
  },
  facultySignText: {
    color: "#0041C5",
    fontSize: 14,
    fontWeight: "600",
  },
});
