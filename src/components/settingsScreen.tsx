import { Stack, type Href } from "expo-router";
import { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuthStore } from "../../stores/authStore";
import { useThemeStore } from "../../stores/themeStore";
import { logoutAndRedirect } from "../lib/navigation";
import { colors, font, useIsDark, useThemedStyles, useUi } from "../lib/theme";
import { useExitConfirmation } from "../lib/useExitConfirmation";
import BackButton from "./backButton";
import ChangePasswordForm from "./changePasswordForm";
import EditDisplayName from "./editDisplayName";
import { ExitConfirmationDialog } from "./exitConfirmationDialog";
import LinkGoogleAccount from "./linkGoogleAccount";
import SettingsPopover from "./settingsPopover";
import ThemeToggle from "./themeToggle";
import ThemedIcon from "./themedIcon";

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  faculty: "Faculty",
  student: "Student",
  student_council_officer: "Student Council",
};

export type SettingsScreenProps = {
  fallbackHref: Href;
};

export default function SettingsScreen({ fallbackHref }: SettingsScreenProps) {
  const fullName = useAuthStore((s) => s.fullName);
  const role = useAuthStore((s) => s.role);
  const studentNumber = useAuthStore((s) => s.studentNumber);

  const ui = useUi();
  const styles = useThemedStyles(baseStyles);
  const isDark = useIsDark();
  const setThemePreference = useThemeStore((s) => s.setPreference);
  const [openPanel, setOpenPanel] = useState<"profile" | "security" | null>(
    null,
  );

  const exit = useExitConfirmation({ onConfirm: logoutAndRedirect });

  const roleLabel = role ? (ROLE_LABELS[role] ?? role) : "—";

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        <View style={styles.titleRow}>
          <BackButton fallbackHref={fallbackHref} />
          <Text style={styles.title}>Settings</Text>
        </View>

        <View style={[ui.card, styles.profileCard]}>
          <Text style={styles.name}>{fullName ?? "—"}</Text>
          <Text style={styles.meta}>Role: {roleLabel}</Text>
          {studentNumber ? (
            <Text style={styles.meta}>ID: {studentNumber}</Text>
          ) : null}
        </View>

        <Text style={[ui.heading, styles.sectionHeading]}>Profile</Text>
        <View style={ui.card}>
          <TouchableOpacity
            style={styles.row}
            onPress={() => setOpenPanel("profile")}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Open profile settings"
          >
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Display name</Text>
              <Text style={styles.rowMeta} numberOfLines={1}>
                {fullName ?? "—"}
              </Text>
            </View>
            <ThemedIcon
              source={require("../app/assets/icons/Right Arrow.png")}
              style={styles.chevron}
            />
          </TouchableOpacity>
        </View>

        <Text style={[ui.heading, styles.sectionHeading]}>Security</Text>
        <View style={ui.card}>
          <TouchableOpacity
            style={styles.row}
            onPress={() => setOpenPanel("security")}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Open security settings"
          >
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Password</Text>
              <Text style={styles.rowMeta}>Change your password</Text>
            </View>
            <ThemedIcon
              source={require("../app/assets/icons/Right Arrow.png")}
              style={styles.chevron}
            />
          </TouchableOpacity>
        </View>

        <Text style={[ui.heading, styles.sectionHeading]}>
          Connected Accounts
        </Text>
        <View style={ui.card}>
          <View style={styles.connectedBody}>
            <LinkGoogleAccount />
          </View>
        </View>

        <Text style={[ui.heading, styles.sectionHeading]}>Appearance</Text>
        <View style={ui.card}>
          <View style={styles.themeRow}>
            <Text style={styles.themeLabel}>Theme</Text>
            <ThemeToggle
              isDark={isDark}
              onChange={(dark) =>
                void setThemePreference(dark ? "dark" : "light")
              }
            />
          </View>
        </View>

        <TouchableOpacity
          style={styles.logoutButton}
          activeOpacity={0.8}
          onPress={exit.show}
        >
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>

        <Text style={styles.copyright}>© 2027 Dumalo</Text>
      </ScrollView>

      <SettingsPopover
        visible={openPanel === "profile"}
        title="Profile"
        onClose={() => setOpenPanel(null)}
      >
        <EditDisplayName />
      </SettingsPopover>

      <SettingsPopover
        visible={openPanel === "security"}
        title="Security"
        onClose={() => setOpenPanel(null)}
      >
        <ChangePasswordForm />
      </SettingsPopover>

      <ExitConfirmationDialog
        visible={exit.visible}
        title="Log out?"
        message="You'll be signed out."
        confirmLabel="Log Out"
        cancelLabel="Cancel"
        destructive
        onConfirm={exit.confirm}
        onCancel={exit.hide}
      />
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },

  scroll: {
    paddingHorizontal: 20,
    paddingBottom: 32,
    gap: 12,
  },

  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 24,
    marginBottom: 4,
  },

  title: {
    color: colors.ink,
    fontSize: 26,
    fontWeight: "800",
    fontFamily: font,
  },

  profileCard: {
    gap: 4,
  },

  sectionHeading: {
    marginTop: 8,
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

  themeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },

  themeLabel: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: "600",
    fontFamily: font,
  },

  connectedBody: {
    // LinkGoogleAccount pulls its row up 15px to sit inside a card that had an
    // empty header. Our cards have no header, so cancel the offset here.
    paddingTop: 15,
  },

  name: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "700",
    fontFamily: font,
  },

  meta: {
    color: colors.mutedLight,
    fontSize: 13,
    fontFamily: font,
  },

  logoutButton: {
    height: 52,
    marginTop: 4,
    borderRadius: 14,
    backgroundColor: colors.redFill,
    alignItems: "center",
    justifyContent: "center",
  },

  logoutText: {
    color: colors.red,
    fontSize: 15,
    fontWeight: "700",
    fontFamily: font,
  },

  copyright: {
    marginTop: 4,
    textAlign: "center",
    color: colors.muted,
    fontSize: 12,
    fontFamily: font,
  },
});
