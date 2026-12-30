import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthStore } from "../../../stores/authStore";
import { supabase } from "../../lib/supabase";
import { organizationSignupSchema } from "../../lib/validation";

import BackButton from "@/components/backButton";
import { useThemeColors, useThemedStyles } from "../../lib/theme";

const BLUE = "#305CDE";
const FADED_BLUE = "#F0F3FF";

type FunctionError = {
  message?: string;
  context?: { json?: () => Promise<any> };
};

// supabase-js exposes the raw Response on HTTP errors; read its JSON body so
// we can surface the edge function's real message (e.g. "That organization URL
// is already taken") instead of a generic error.
async function readFunctionError(err: unknown): Promise<string | null> {
  const e = err as FunctionError | null;
  try {
    const body = await e?.context?.json?.();
    if (body?.error) return String(body.error);
  } catch {
    // Response body wasn't JSON — fall through to the generic message.
  }
  return e?.message ? String(e.message) : null;
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
}

export default function CreateOrganization() {
  const styles = useThemedStyles(baseStyles);
  const themeColors = useThemeColors();
  const router = useRouter();

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Start from a clean slate — creating an org must not collide with a
  // leftover session from a previous user.
  useEffect(() => {
    useAuthStore.getState().logout();
  }, []);

  const parsed = organizationSignupSchema.safeParse({
    name: name.trim(),
    slug: slug.trim(),
    fullName: fullName.trim(),
    email: email.trim(),
    password,
    confirmPassword,
  });
  const canSubmit = parsed.success && !loading;

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugTouched) setSlug(slugify(value));
  };

  const handleSlugChange = (value: string) => {
    setSlugTouched(true);
    setSlug(slugify(value));
  };

  const handleCreate = async () => {
    const result = organizationSignupSchema.safeParse({
      name: name.trim(),
      slug: slug.trim(),
      fullName: fullName.trim(),
      email: email.trim(),
      password,
      confirmPassword,
    });
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Please check the form.");
      return;
    }

    setLoading(true);
    setError(null);

    const input = result.data;
    try {
      const { data, error: fnError } = await supabase.functions.invoke(
        "create-organization",
        {
          body: {
            name: input.name,
            slug: input.slug,
            fullName: input.fullName,
            email: input.email,
            password: input.password,
          },
        },
      );

      if (fnError) {
        setError((await readFunctionError(fnError)) ?? "Something went wrong.");
        return;
      }
      if (data?.error) {
        setError(String(data.error));
        return;
      }

      // Sign the new head in, refresh the store, then land on the admin panel.
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: input.email,
        password: input.password,
      });
      if (signInError) {
        setError(
          "Your organization was created, but we couldn't sign you in. Please sign in with your email and password.",
        );
        return;
      }

      await useAuthStore.getState().hydrate();
      router.replace("/admin");
    } catch (err) {
      setError((await readFunctionError(err)) ?? "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <BackButton style={styles.backButton} fallbackHref="/role" />
            <Text style={styles.headerTitle}>Create Organization</Text>
            <View style={styles.headerSpacer} />
          </View>

          <View style={styles.content}>
            <Text style={styles.title}>Set Up Your School</Text>
            <Text style={styles.subtitle}>
              Create your organization and become its head administrator.
            </Text>

            <View style={styles.formCard}>
              <View style={styles.field}>
                <Text style={styles.label}>Organization Name</Text>
                <View style={styles.inputContainer}>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. University of San Carlos"
                    placeholderTextColor={themeColors.placeholder}
                    value={name}
                    onChangeText={handleNameChange}
                    autoCapitalize="words"
                  />
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Organization URL</Text>
                <View style={styles.inputContainer}>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. usc"
                    placeholderTextColor={themeColors.placeholder}
                    value={slug}
                    onChangeText={handleSlugChange}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
                <Text style={styles.hint}>
                  Lowercase letters, numbers, or hyphens. Used to identify your
                  organization.
                </Text>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Your Full Name</Text>
                <View style={styles.inputContainer}>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. Juan Dela Cruz"
                    placeholderTextColor={themeColors.placeholder}
                    value={fullName}
                    onChangeText={setFullName}
                    autoCapitalize="words"
                  />
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Email</Text>
                <View style={styles.inputContainer}>
                  <TextInput
                    style={styles.input}
                    placeholder="you@school.edu"
                    placeholderTextColor={themeColors.placeholder}
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Password</Text>
                <View style={styles.inputContainer}>
                  <TextInput
                    style={styles.input}
                    placeholder="At least 8 characters"
                    placeholderTextColor={themeColors.placeholder}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Confirm Password</Text>
                <View style={styles.inputContainer}>
                  <TextInput
                    style={styles.input}
                    placeholder="Re-enter your password"
                    placeholderTextColor={themeColors.placeholder}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
              </View>

              {error && (
                <View style={styles.messageBoxError}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              <TouchableOpacity
                style={[
                  styles.createButton,
                  !canSubmit && styles.createButtonDisabled,
                ]}
                onPress={handleCreate}
                disabled={!canSubmit}
                activeOpacity={0.8}
              >
                <Text style={styles.createButtonText}>
                  {loading ? "Creating..." : "Create Organization"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FBFBFF",
  },

  flex: {
    flex: 1,
  },

  scroll: {
    paddingBottom: 48,
  },

  header: {
    height: 72,
    paddingHorizontal: 24,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F6",
    marginTop: 30,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  backButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#171A2B",
    fontFamily: "Inter_400Regular",
  },

  headerSpacer: {
    width: 42,
  },

  content: {
    paddingHorizontal: 30,
    paddingTop: 34,
  },

  title: {
    fontSize: 31,
    fontWeight: "700",
    color: "#111525",
    fontFamily: "Inter_400Regular",
  },

  subtitle: {
    marginTop: 7,
    maxWidth: 330,
    fontSize: 15,
    lineHeight: 22,
    color: "#747789",
    fontFamily: "Inter_400Regular",
  },

  formCard: {
    marginTop: 28,
    padding: 20,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#F0F1F6",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    gap: 17,
  },

  field: {
    gap: 8,
  },

  label: {
    marginLeft: 3,
    fontSize: 13,
    fontWeight: "600",
    color: "#55596B",
    fontFamily: "Inter_400Regular",
  },

  hint: {
    marginLeft: 3,
    fontSize: 12,
    lineHeight: 17,
    color: "#8A8DA0",
    fontFamily: "Inter_400Regular",
  },

  inputContainer: {
    height: 53,
    paddingHorizontal: 15,
    borderRadius: 12,
    backgroundColor: FADED_BLUE,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  input: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 0,
    color: "#171C2E",
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },

  messageBoxError: {
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: "#FFF0F0",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  errorText: {
    flex: 1,
    color: "#C93636",
    fontSize: 13,
    lineHeight: 18,
  },

  createButton: {
    height: 55,
    marginTop: 4,
    borderRadius: 13,
    backgroundColor: BLUE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    shadowColor: BLUE,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.2,
    shadowRadius: 7,
    elevation: 4,
  },

  createButtonDisabled: {
    opacity: 0.4,
  },

  createButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    fontFamily: "Inter_400Regular",
  },
});
