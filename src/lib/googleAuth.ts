import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { supabase } from "./supabase";

export async function signInWithGoogle() {
  try {
    const redirectTo = Linking.createURL("auth/callback", {
      scheme: "attend",
    });

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    });

    if (error) throw error;
    if (!data.url) throw new Error("No Google authentication URL returned.");

    const result = await WebBrowser.openAuthSessionAsync(
      data.url,
      redirectTo
    );

    if (result.type !== "success") {
      return { success: false, message: "Authentication cancelled." };
    }

    const url = new URL(result.url);
    const params = new URLSearchParams(
      url.hash.startsWith("#") ? url.hash.slice(1) : url.hash
    );

    const access_token = params.get("access_token");
    const refresh_token = params.get("refresh_token");

    if (!access_token || !refresh_token) {
      throw new Error("Could not retrieve authentication tokens.");
    }

    const { error: sessionError } = await supabase.auth.setSession({
      access_token,
      refresh_token,
    });

    if (sessionError) throw sessionError;

    return { success: true };
  } catch (error) {
    console.error("Google sign-in error:", error);
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "Google sign-in failed.",
    };
  }
}