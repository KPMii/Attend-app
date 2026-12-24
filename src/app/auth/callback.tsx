import * as WebBrowser from "expo-web-browser";
import { useEffect } from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";

export default function AuthCallback() {
  useEffect(() => {
    if (Platform.OS !== "web") return;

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
  }, []);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#305CDE" />
      <Text style={styles.text}>Completing sign-in…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: "#F9F9FF",
  },
  text: { color: "#6B7280", fontSize: 15, fontWeight: "600" },
});
