import { Stack } from "expo-router";
import { useEffect, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthStore } from "../../../stores/authStore";
import BackButton from "../../components/backButton";
import { ExitConfirmationDialog } from "../../components/exitConfirmationDialog";
import {
  getFacultyAssignments,
  type FacultyAssignment,
} from "../../lib/facultyAssignments";
import { logoutAndRedirect } from "../../lib/navigation";
import { colors, font, useThemedStyles, useUi } from "../../lib/theme";
import { useExitConfirmation } from "../../lib/useExitConfirmation";

export default function FacultyProfile() {
  const styles = useThemedStyles(baseStyles);
  const ui = useUi();
  const fullName = useAuthStore((s) => s.fullName);
  const userId = useAuthStore((s) => s.userId);
  const role = useAuthStore((s) => s.role);

  const [assignments, setAssignments] = useState<FacultyAssignment[]>([]);
  const [loading, setLoading] = useState(true);

  const exit = useExitConfirmation({
    onConfirm: logoutAndRedirect,
    enabled: false,
  });

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }
    getFacultyAssignments(userId).then((data) => {
      setAssignments(data);
      setLoading(false);
    });
  }, [userId]);

  const uniqueSubjects = [
    ...new Map(
      assignments.map((a) => [a.subject_id, a.subject_name ?? ""]),
    ).values(),
  ];

  const roleLabel =
    role === "student_council_officer"
      ? "Student Council"
      : role === "admin"
        ? "Administrator"
        : "Faculty";

  const initials =
    (fullName ?? "")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "?";

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="light-content" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        <View style={styles.hero}>
          <View style={styles.topBar}>
            <BackButton
              fallbackHref="/faculty"
              iconStyle={{ tintColor: colors.white }}
            />
          </View>
          <Text style={styles.name}>{fullName ?? "—"}</Text>

          <View style={styles.badge}>
            <Text style={styles.badgeText}>{roleLabel}</Text>
          </View>
        </View>

        <View style={styles.body}>
          <Text style={ui.heading}>My Subjects</Text>

          <View style={ui.card}>
            {loading ? (
              <Text style={styles.empty}>Loading...</Text>
            ) : uniqueSubjects.length === 0 ? (
              <Text style={styles.empty}>
                No subjects assigned yet. Ask your admin to assign your teaching
                load.
              </Text>
            ) : (
              <View style={styles.chipRow}>
                {uniqueSubjects.map((s, i) => (
                  <View key={`${s}-${i}`} style={styles.chip}>
                    <Text style={styles.chipText}>{s}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          <Text style={ui.heading}>My Sections</Text>

          <View style={ui.card}>
            {loading ? (
              <Text style={styles.empty}>Loading...</Text>
            ) : assignments.length === 0 ? (
              <Text style={styles.empty}>No sections assigned yet.</Text>
            ) : (
              <View style={styles.list}>
                {assignments.map((a, idx) => (
                  <View
                    key={a.id}
                    style={[styles.row, idx > 0 && styles.rowDivider]}
                  >
                    <View style={styles.rowText}>
                      <Text style={styles.rowSubject}>{a.subject_name}</Text>
                      <Text style={styles.rowSection}>{a.section_name}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>

          <TouchableOpacity
            style={styles.logoutBtn}
            activeOpacity={0.8}
            onPress={exit.show}
          >
            <Text style={styles.logoutBtnText}>Log Out</Text>
          </TouchableOpacity>
        </View>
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
    backgroundColor: colors.blue,
  },

  scroll: {
    paddingBottom: 48,
  },

  hero: {
    backgroundColor: colors.blue,
    paddingHorizontal: 24,
    paddingBottom: 64,
    alignItems: "center",
  },

  topBar: {
    alignSelf: "stretch",
    marginTop: 56,
    marginLeft: -8,
  },

  avatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.24)",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
    marginBottom: 14,
  },

  avatarText: {
    color: colors.white,
    fontSize: 26,
    fontWeight: "800",
    fontFamily: font,
  },

  name: {
    color: colors.white,
    fontSize: 22,
    fontWeight: "800",
    fontFamily: font,
    textAlign: "center",
  },

  badge: {
    backgroundColor: "rgba(255,255,255,0.16)",
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 14,
    marginTop: 10,
  },

  badgeText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.4,
    fontFamily: font,
  },

  body: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -28,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 24,
    gap: 16,
  },

  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },

  chip: {
    backgroundColor: colors.fadedBlue,
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 13,
  },

  chipText: {
    color: colors.blue,
    fontSize: 13,
    fontWeight: "700",
    fontFamily: font,
  },

  list: {
    gap: 0,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },

  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },

  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.fadedBlue,
    alignItems: "center",
    justifyContent: "center",
  },

  rowIconText: {
    color: colors.blue,
    fontSize: 16,
    fontWeight: "800",
    fontFamily: font,
  },

  rowText: {
    flex: 1,
  },

  rowSubject: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: "700",
    fontFamily: font,
  },

  rowSection: {
    color: colors.muted,
    fontSize: 13,
    marginTop: 2,
    fontFamily: font,
  },

  empty: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    fontFamily: font,
  },

  logoutBtn: {
    height: 52,
    borderRadius: 14,
    backgroundColor: colors.redFill,
    alignItems: "center",
    justifyContent: "center",
  },

  logoutBtnText: {
    color: colors.red,
    fontSize: 15,
    fontWeight: "700",
    fontFamily: font,
  },
});
