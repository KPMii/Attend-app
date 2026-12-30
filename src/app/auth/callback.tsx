import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  completeRecoveryFromUrl,
  isPasswordRecoveryUrl,
} from "../../lib/passwordReset";
import { useThemeColors, useThemedStyles } from "../../lib/theme";

export default function AuthCallback() {
  const styles = useThemedStyles(baseStyles);
  const themeColors = useThemeColors();
  const router = useRouter();
  const url = Linking.useLinkingURL();
  const isRecovery = url ? isPasswordRecoveryUrl(url) : false;
  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== "web" || isRecovery) return;

    const result = WebBrowser.maybeCompleteAuthSession();
    if (__DEV__) {
      console.log("[googleAuth] maybeCompleteAuthSession:", result);
    }

    if (result.type !== "success") {
      const retry = WebBrowser.maybeCompleteAuthSession({
        skipRedirectCheck: true,
      });
      if (__DEV__) {
        console.log("[googleAuth] maybeCompleteAuthSession (retry):", retry);
      }
    }
  }, [isRecovery]);

  // Password recovery: the email link lands here with the recovery session in
  // the URL (same tokens the Google flow handles). Restore the session, then
  // send the user to the "choose a new password" screen.
  useEffect(() => {
    if (!url || !isRecovery) return;

    let cancelled = false;
    setRecoveryError(null);

    (async () => {
      try {
        await completeRecoveryFromUrl(url);
        if (!cancelled) router.replace("/reset-password");
      } catch (error) {
        console.error("Password recovery error:", error);
        if (__DEV__) {
          // Strip query/hash so we never log tokens.
          console.log("[passwordReset] failed URL:", url.split(/[?#]/)[0]);
        }
        if (!cancelled) {
          setRecoveryError(
            error instanceof Error
              ? error.message
              : "This password reset link is invalid or has expired.",
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [url, isRecovery, router]);

  if (recoveryError) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorTitle}>Reset link problem</Text>
        <Text style={styles.errorText}>{recoveryError}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => router.replace("/forgot-password")}
          activeOpacity={0.85}
        >
          <Text style={styles.retryButtonText}>Request a new link</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={themeColors.blueText} />
      <Text style={styles.text}>
        {isRecovery ? "Preparing your password reset…" : "Completing sign-in…"}
      </Text>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 24,
    backgroundColor: "#F9F9FF",
  },
  text: { color: "#6B7280", fontSize: 15, fontWeight: "600" },
  errorTitle: { color: "#111C2D", fontSize: 20, fontWeight: "bold" },
  errorText: {
    color: "#F2816B",
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  retryButton: {
    backgroundColor: "#305CDE",
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 24,
    marginTop: 8,
  },
  retryButtonText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
});
