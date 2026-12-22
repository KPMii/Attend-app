import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { supabase } from "./supabase";

type OAuthResult =
  | { success: true }
  | { success: false; message: string; cancelled?: boolean };

type LinkedGoogleStatus = {
  linked: boolean;
  email: string | null;
};

// True while an in-app OAuth session is open. The `/auth/callback` route uses
// this to tell "the flow that started this redirect is still running" apart
// from "the app was launched by the redirect and nobody else is going to
// install the session for us".
let oauthFlowInFlight = false;

export function isOAuthFlowInFlight() {
  return oauthFlowInFlight;
}

function getRedirectUrl() {
  // Let Expo resolve the scheme for the current runtime:
  //   Expo Go                      -> exp://<dev-server>:8081/--/auth/callback
  //   development / release builds -> attend://auth/callback (app.json `scheme`)
  //   web                          -> <origin>/auth/callback
  // Never force `scheme: "attend"` here: Expo Go only registers the `exp`
  // scheme, so an `attend://` link can never be handed back to the app and the
  // OAuth tab just hangs. Every URL this can produce must be allowlisted in
  // Supabase (Authentication -> URL Configuration -> Redirect URLs), e.g.
  // `attend://auth/callback` and `exp://**`.
  const url = Linking.createURL("auth/callback");
  if (__DEV__) {
    const runtime =
      Constants.executionEnvironment === ExecutionEnvironment.StoreClient
        ? "Expo Go"
        : Constants.executionEnvironment;
    console.log("[googleAuth] OAuth redirect URL:", url, `(${runtime})`);
  }
  return url;
}

export async function completeOAuthFromUrl(rawUrl: string): Promise<void> {
  const url = new URL(rawUrl);
  const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
  const queryParams = new URLSearchParams(url.search);

  const errorDescription =
    hashParams.get("error_description") || queryParams.get("error_description");
  if (errorDescription) throw new Error(errorDescription);

  const access_token = hashParams.get("access_token");
  const refresh_token = hashParams.get("refresh_token");

  if (access_token && refresh_token) {
    const { error } = await supabase.auth.setSession({
      access_token,
      refresh_token,
    });
    if (error) throw error;
    return;
  }

  const code = queryParams.get("code");
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    return;
  }

  throw new Error("Could not retrieve authentication tokens.");
}

async function runOAuthFlow(
  startUrl: (redirectTo: string) => Promise<string>,
  cancelMessage: string,
): Promise<OAuthResult> {
  oauthFlowInFlight = true;
  try {
    const redirectTo = getRedirectUrl();
    const url = await startUrl(redirectTo);

    const result = await WebBrowser.openAuthSessionAsync(url, redirectTo);
    if (__DEV__) {
      // Strip query/hash so we never log tokens.
      console.log(
        "[googleAuth] auth session result:",
        result.type,
        result.type === "success" ? result.url.split(/[?#]/)[0] : "",
      );
    }
    if (result.type !== "success") {
      return { success: false, message: cancelMessage, cancelled: true };
    }

    await completeOAuthFromUrl(result.url);
    return { success: true };
  } catch (error) {
    console.error("Google OAuth error:", error);
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "Google authentication failed.",
    };
  } finally {
    oauthFlowInFlight = false;
  }
}

// Sign in (or create) an account with Google. Used from the onboarding screen.
export async function signInWithGoogle(): Promise<OAuthResult> {
  return runOAuthFlow(async (redirectTo) => {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    });

    if (error) throw error;
    if (!data.url) throw new Error("No Google authentication URL returned.");
    return data.url;
  }, "Google sign-in cancelled.");
}

// Attach a Google identity to the *currently signed-in* user. Used from
// Settings. Requires "Manual Identity Linking" to be enabled in the Supabase
// project's auth settings.
export async function linkGoogleAccount(): Promise<OAuthResult> {
  return runOAuthFlow(async (redirectTo) => {
    const { data, error } = await supabase.auth.linkIdentity({
      provider: "google",
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    });

    if (error) throw error;
    if (!data?.url) throw new Error("No Google linking URL returned.");
    return data.url;
  }, "Google account linking cancelled.");
}

export async function hasLinkedGoogle(): Promise<LinkedGoogleStatus> {
  const { data, error } = await supabase.auth.getUserIdentities();
  if (error) throw error;

  const google = data.identities.find(
    (identity) => identity.provider === "google",
  );
  const email = google?.identity_data?.email;

  return {
    linked: Boolean(google),
    email: email ? String(email) : null,
  };
}

export async function unlinkGoogleAccount(): Promise<OAuthResult> {
  try {
    const { data, error } = await supabase.auth.getUserIdentities();
    if (error) throw error;

    const google = data.identities.find(
      (identity) => identity.provider === "google",
    );
    if (!google) {
      return { success: false, message: "No Google account is linked." };
    }

    const { error: unlinkError } = await supabase.auth.unlinkIdentity(google);
    if (unlinkError) throw unlinkError;

    return { success: true };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Could not unlink Google account.",
    };
  }
}