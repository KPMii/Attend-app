import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Linking from "expo-linking";
import { supabase } from "./supabase";

type PasswordResetResult =
  { success: true } | { success: false; message: string };

// The recovery link points at the same /auth/callback route the Google OAuth
// flow uses (src/lib/googleAuth.ts). Supabase redirects there with the
// recovery session attached, the callback screen completes it, and the user
// lands on /reset-password.
function getRedirectUrl() {
  const url = Linking.createURL("auth/callback");
  if (__DEV__) {
    const runtime =
      Constants.executionEnvironment === ExecutionEnvironment.StoreClient
        ? "Expo Go"
        : Constants.executionEnvironment;
    console.log("[passwordReset] reset redirect URL:", url, `(${runtime})`);
  }
  return url;
}

// True when the URL is a Supabase password-recovery redirect
// (…/auth/callback#access_token=…&type=recovery or ?type=recovery).
export function isPasswordRecoveryUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);
    const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
    const queryParams = new URLSearchParams(url.search);
    return (
      hashParams.get("type") === "recovery" ||
      queryParams.get("type") === "recovery"
    );
  } catch {
    return false;
  }
}

// Same handling as completeOAuthFromUrl in googleAuth.ts: accepts either the
// implicit-flow tokens in the hash fragment or the PKCE `code` query param.
export async function completeRecoveryFromUrl(rawUrl: string): Promise<void> {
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

  throw new Error("Could not retrieve the password reset session.");
}

// Ask Supabase to email a recovery link that redirects back into the app.
export async function requestPasswordReset(
  email: string,
): Promise<PasswordResetResult> {
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: getRedirectUrl(),
    });
    if (error) throw error;
    return { success: true };
  } catch (error) {
    console.error("Password reset request error:", error);
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Could not send the reset email.",
    };
  }
}

// Set the new password on the session restored by the recovery link.
export async function updatePassword(
  newPassword: string,
): Promise<PasswordResetResult> {
  try {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    return { success: true };
  } catch (error) {
    console.error("Password update error:", error);
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Could not update your password.",
    };
  }
}
