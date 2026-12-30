import { Stack, type Href } from "expo-router";
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useColorScheme,
} from "react-native";
import { useAuthStore } from "../../stores/authStore";
import { useThemeStore, type ThemePreference } from "../../stores/themeStore";
import { logoutAndRedirect } from "../lib/navigation";
import { colors, font, useThemedStyles, useUi } from "../lib/theme";
import { useExitConfirmation } from "../lib/useExitConfirmation";
import BackButton from "./backButton";
import ChangePasswordForm from "./changePasswordForm";
import EditDisplayName from "./editDisplayName";
import { ExitConfirmationDialog } from "./exitConfirmationDialog";
import LinkGoogleAccount from "./linkGoogleAccount";
import OptionPicker from "./optionPicker";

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

  const exit = useExitConfirmation({ onConfirm: logoutAndRedirect });

  const systemScheme = useColorScheme();
  const themePreference = useThemeStore((s) => s.preference);
  const setThemePreference = useThemeStore((s) => s.setPreference);

  const themeItems = [
    {
      id: "system",
      label: "Follow device",
      meta: `Device is ${systemScheme === "dark" ? "dark" : "light"}`,
    },
    { id: "light", label: "Light" },
    { id: "dark", label: "Dark" },
  ];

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
          <Text style={ui.label}>Display Name</Text>
          <EditDisplayName />
        </View>

        <Text style={[ui.heading, styles.sectionHeading]}>Security</Text>
        <View style={ui.card}>
          <ChangePasswordForm />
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
          <Text style={ui.label}>Theme</Text>
          <OptionPicker
            items={themeItems}
            selectedId={themePreference}
            onSelect={(id) => setThemePreference(id as ThemePreference)}
          />
        </View>

        <TouchableOpacity
          style={styles.logoutButton}
          activeOpacity={0.8}
          onPress={exit.show}
        >
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
      </ScrollView>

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
    paddingBottom: 48,
    gap: 12,
  },

  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 72,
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
});
