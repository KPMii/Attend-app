import { useLocalSearchParams, useRouter } from "expo-router";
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
import { logAction } from "../../../lib/audit";
import { supabase } from "../../../lib/supabase";
import { useNavigationLock } from "../../../lib/useNavigationLock";

import BackButton from "@/components/backButton";
import SettingsPopover from "../../../components/settingsPopover";
import ThemedIcon from "../../../components/themedIcon";
import {
  colors,
  font,
  useThemeColors,
  useThemedStyles,
  useUi,
} from "../../../lib/theme";

const FADED_BLUE = "#F0F3FF";
const BG = "#FBFBFF";
const WHITE = "#FFFFFF";
const INK = "#171C2E";
const MUTED = "#85899B";
const BORDER = "#F1F1F6";
const RED_FILL = "#FFD8D4";
const RED = "#D90000";

export default function FacultyDetail() {
  const styles = useThemedStyles(baseStyles);
  const themeColors = useThemeColors();
  const ui = useUi();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { guard, isLocked } = useNavigationLock();

  const [fullName, setFullName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [showPassword, setShowPassword] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [resetting, setResetting] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [openPanel, setOpenPanel] = useState<"profile" | "security" | null>(
    null,
  );

  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    loadProfile();
  }, [id]);

  const loadProfile = async () => {
    const { data } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", id)
      .single();

    if (data) {
      setFullName(data.full_name ?? "");
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    setError("");

    const { error: saveError } = await supabase
      .from("profiles")
      .update({ full_name: fullName.trim() })
      .eq("id", id);

    setSaving(false);
    if (!saveError) {
      setSaved(true);
      logAction("profile_updated", {
        tableName: "profiles",
        recordId: id as string,
        description: `Updated faculty profile: ${fullName}`,
      });
      setTimeout(() => setSaved(false), 2000);
    } else {
      setError(saveError.message);
    }
  };

  const handleDelete = () =>
    guard(async () => {
      setDeleting(true);
      setError("");

      const { data, error: fnError } = await supabase.functions.invoke(
        "delete-account",
        { body: { targetUserId: id } },
      );

      setDeleting(false);

      if (fnError || data?.error) {
        setError(data?.error ?? "Failed to delete account");
        return;
      }

      logAction("profile_updated", {
        tableName: "profiles",
        recordId: id as string,
        description: `Deleted faculty account: ${fullName}`,
      });
      router.back();
    });

  const handleResetPassword = async () => {
    setError("");
    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    setResetting(true);
    const { data, error: fnError } = await supabase.functions.invoke(
      "reset-password",
      { body: { targetUserId: id, newPassword } },
    );
    setResetting(false);

    if (fnError || data?.error) {
      setError(data?.error ?? "Failed to reset password");
      return;
    }

    setNewPassword("");
    setResetDone(true);
    logAction("profile_updated", {
      tableName: "profiles",
      recordId: id as string,
      description: `Reset password for: ${fullName}`,
    });
    setTimeout(() => setResetDone(false), 2000);
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <View style={styles.header}>
          <BackButton style={styles.backButton} fallbackHref="/admin/faculty" />
          <Text style={styles.headerTitle}>Faculty Detail</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {error ? (
            <View style={styles.messageBoxError}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <Text style={styles.title}>Faculty Profile</Text>

          <Text style={styles.subtitle}>
            Manage this faculty member's account details.
          </Text>

          <Text style={[ui.heading, styles.sectionHeadingMargin]}>Profile</Text>
          <View style={[ui.card, styles.sectionCardMargin]}>
            <TouchableOpacity
              style={styles.row}
              onPress={() => setOpenPanel("profile")}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Edit faculty profile"
            >
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>Full name</Text>
                <Text style={styles.rowMeta} numberOfLines={1}>
                  {fullName || "—"}
                </Text>
              </View>
              <ThemedIcon
                source={require("../../assets/icons/Right Arrow.png")}
                style={styles.chevron}
              />
            </TouchableOpacity>
          </View>

          <Text style={[ui.heading, styles.sectionHeadingMargin]}>
            Security
          </Text>
          <View style={[ui.card, styles.sectionCardMargin]}>
            <TouchableOpacity
              style={styles.row}
              onPress={() => setOpenPanel("security")}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Reset faculty password"
            >
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>Password</Text>
                <Text style={styles.rowMeta}>Reset password</Text>
              </View>
              <ThemedIcon
                source={require("../../assets/icons/Right Arrow.png")}
                style={styles.chevron}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.sectionCard}>
            {!showDeleteConfirm ? (
              <TouchableOpacity
                style={styles.dangerButton}
                onPress={() => setShowDeleteConfirm(true)}
                activeOpacity={0.8}
              >
                <Text style={styles.dangerButtonText}>Delete Account</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.confirmBlock}>
                <Text style={styles.confirmText}>
                  This permanently deletes {fullName}'s account. This cannot be
                  undone.
                </Text>

                <View style={styles.confirmRow}>
                  <TouchableOpacity
                    style={[
                      styles.dangerButton,
                      styles.confirmDeleteButton,
                      (deleting || isLocked) && styles.buttonDisabled,
                    ]}
                    onPress={handleDelete}
                    disabled={deleting || isLocked}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.dangerButtonText}>
                      {deleting ? "Deleting..." : "Confirm Delete"}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.cancelButton, styles.confirmCancelButton]}
                    onPress={() => setShowDeleteConfirm(false)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <SettingsPopover
        visible={openPanel === "profile"}
        title="Profile"
        onClose={() => setOpenPanel(null)}
      >
        <View style={styles.popoverForm}>
          <Text style={ui.label}>FULL NAME</Text>
          <View style={ui.field}>
            <TextInput
              style={ui.fieldText}
              value={fullName}
              onChangeText={setFullName}
              placeholder="Faculty full name"
              placeholderTextColor={themeColors.placeholder}
              autoCapitalize="words"
            />
          </View>

          {error ? <Text style={styles.popoverError}>{error}</Text> : null}
          {saved ? <Text style={styles.popoverSaved}>Saved</Text> : null}

          <TouchableOpacity
            style={[ui.pillButton, saving && ui.pillButtonDisabled]}
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.8}
          >
            <Text style={ui.pillButtonText}>
              {saving ? "Saving..." : "Save Changes"}
            </Text>
          </TouchableOpacity>
        </View>
      </SettingsPopover>

      <SettingsPopover
        visible={openPanel === "security"}
        title="Security"
        onClose={() => setOpenPanel(null)}
      >
        <View style={styles.popoverForm}>
          <Text style={ui.label}>NEW PASSWORD</Text>
          <View style={ui.field}>
            <TextInput
              style={ui.fieldText}
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder={showPassword ? "At least 6 characters" : "••••••••"}
              placeholderTextColor={themeColors.placeholder}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TouchableOpacity
              style={styles.eyeButton}
              onPress={() => setShowPassword(!showPassword)}
              activeOpacity={0.7}
            >
              <ThemedIcon
                source={require("../../assets/icons/eye.png")}
                style={styles.eyeIcon}
              />
            </TouchableOpacity>
          </View>

          {error ? <Text style={styles.popoverError}>{error}</Text> : null}
          {resetDone ? (
            <Text style={styles.popoverSaved}>Password reset</Text>
          ) : null}

          <TouchableOpacity
            style={[ui.pillButton, resetting && ui.pillButtonDisabled]}
            onPress={handleResetPassword}
            disabled={resetting}
            activeOpacity={0.8}
          >
            <Text style={ui.pillButtonText}>
              {resetting ? "Resetting..." : "Reset Password"}
            </Text>
          </TouchableOpacity>
        </View>
      </SettingsPopover>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG,
  },

  flex: {
    flex: 1,
  },

  header: {
    height: 72,
    paddingHorizontal: 24,
    backgroundColor: WHITE,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    marginTop: 40,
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
    color: INK,
    fontFamily: "Inter_400Regular",
  },

  headerSpacer: {
    width: 42,
  },

  scroll: {
    paddingHorizontal: 30,
    paddingTop: 34,
    paddingBottom: 48,
  },

  messageBoxError: {
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: "#FFF0F0",
    marginBottom: 18,
  },

  errorText: {
    color: "#C93636",
    fontSize: 13,
    lineHeight: 18,
  },

  title: {
    fontSize: 31,
    fontWeight: "700",
    color: "#111525",
    fontFamily: "Inter_400Regular",
  },

  subtitle: {
    marginTop: 7,
    fontSize: 15,
    lineHeight: 22,
    color: MUTED,
    fontFamily: "Inter_400Regular",
    marginBottom: 24,
  },

  sectionCard: {
    marginBottom: 20,
    padding: 20,
    borderRadius: 20,
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: FADED_BLUE,
    gap: 12,
  },

  sectionHeadingMargin: {
    marginTop: 8,
    marginBottom: 8,
  },

  sectionCardMargin: {
    marginBottom: 20,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 44,
  },

  rowText: {
    flex: 1,
    gap: 2,
  },

  rowTitle: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: "600",
    fontFamily: font,
  },

  rowMeta: {
    color: colors.muted,
    fontSize: 13,
    fontFamily: font,
  },

  chevron: {
    width: 14,
    height: 14,
    opacity: 0.55,
  },

  popoverForm: {
    gap: 10,
    paddingBottom: 8,
  },

  popoverError: {
    color: colors.red,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: font,
  },

  popoverSaved: {
    color: colors.success,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: font,
  },

  buttonDisabled: {
    opacity: 0.4,
  },

  eyeButton: {
    width: 30,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },

  eyeIcon: {
    width: 20,
    height: 14,
    tintColor: "#8A8FA0",
  },

  dangerButton: {
    height: 55,
    borderRadius: 13,
    backgroundColor: RED_FILL,
    alignItems: "center",
    justifyContent: "center",
  },

  dangerButtonText: {
    color: RED,
    fontSize: 15,
    fontWeight: "700",
    fontFamily: "Inter_400Regular",
  },

  cancelButton: {
    height: 55,
    borderRadius: 13,
    backgroundColor: FADED_BLUE,
    alignItems: "center",
    justifyContent: "center",
  },

  cancelButtonText: {
    color: INK,
    fontSize: 15,
    fontWeight: "700",
    fontFamily: "Inter_400Regular",
  },

  confirmBlock: {
    gap: 12,
  },

  confirmRow: {
    flexDirection: "row",
    gap: 10,
  },

  confirmDeleteButton: {
    flex: 1,
  },

  confirmCancelButton: {
    flex: 1,
  },

  confirmText: {
    color: MUTED,
    fontSize: 13,
    lineHeight: 19,
  },
});
