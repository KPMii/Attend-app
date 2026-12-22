import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect } from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useAuthStore } from "../../../stores/authStore";
import {
  completeOAuthFromUrl,
  isOAuthFlowInFlight,
} from "../../lib/googleAuth";
import { routeForRole } from "../../lib/navigation";
import { supabase } from "../../lib/supabase";

// How long to wait for the OAuth flow that opened this route to finish before
// taking over. The flow installs the session itself; we only watch it so we can
// send the user somewhere once it's done.
const FLOW_POLL_INTERVAL_MS = 200;
const FLOW_POLL_ATTEMPTS = 100;

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function AuthCallback() {
  const router = useRouter();

  useEffect(() => {
    if (Platform.OS === "web") {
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
      return;
    }

    // Native: the redirect (`.../auth/callback#access_token=...`) opens this
    // route through expo-router. Usually the in-app flow from googleAuth.ts is
    // still running and installs the session itself, so wait for it. If the app
    // was launched by the redirect (cold start) nobody else will, so complete
    // the session from the link here.
    const startedSignedIn = Boolean(useAuthStore.getState().role);
    let cancelled = false;

    const finish = async () => {
      for (
        let attempt = 0;
        attempt < FLOW_POLL_ATTEMPTS && !cancelled;
        attempt++
      ) {
        if (!isOAuthFlowInFlight()) break;
        await wait(FLOW_POLL_INTERVAL_MS);
      }
      if (cancelled) return;

      const linkUrl = Linking.getLinkingURL();
      const hasTokens = Boolean(
        linkUrl && /[#?&](access_token|code)=/.test(linkUrl),
      );

      const { data } = await supabase.auth.getSession();
      if (!data.session && hasTokens && linkUrl) {
        try {
          await completeOAuthFromUrl(linkUrl);
        } catch (error) {
          if (__DEV__) {
            console.log(
              "[googleAuth] callback route could not complete session:",
              error,
            );
          }
        }
      }
      if (cancelled) return;

      await useAuthStore.getState().hydrate();
      if (cancelled) return;

      const { role } = useAuthStore.getState();

      if (startedSignedIn && router.canGoBack()) {
        // Linking a Google identity from Settings: return to where we were.
        router.back();
      } else if (role) {
        router.replace(routeForRole(role));
      } else if (router.canGoBack()) {
        // The flow failed or the account isn't provisioned; the screen that
        // started it shows the reason.
        router.back();
      } else {
        router.replace("/");
      }
    };

    finish();

    return () => {
      cancelled = true;
    };
  }, [router]);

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
