import { FunctionsHttpError } from "@supabase/supabase-js";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Image,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthStore } from "../../../../stores/authStore";
import { logAction } from "../../../lib/audit";
import { PAGE_SIZE, getRange } from "../../../lib/pagination";
import { supabase } from "../../../lib/supabase";
import { useNavigationLock } from "../../../lib/useNavigationLock";
import {
  colors,
  font,
  useStatusBarStyle,
  useThemeColors,
  useThemedStyles,
  useUi,
} from "../../../lib/theme";

import BackButton from "@/components/backButton";
import SettingsPopover from "../../../components/settingsPopover";
import ThemedIcon from "../../../components/themedIcon";

const BLUE = "#305CDE";
const BLACK = "#000";
const FADED_BLUE = "#F0F3FF";
const BG = "#FBFBFF";
const WHITE = "#FFFFFF";
const INK = "#171C2E";
const BORDER = "#F1F1F6";

type AttendanceRecord = {
  id: string;
  status: string;
  scanned_at: string;
  sessions: { subject: string; room: string; created_at: string } | null;
};

export default function StudentDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { guard, isLocked } = useNavigationLock();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const styles = useThemedStyles(baseStyles);
  const ui = useUi();
  const themeColors = useThemeColors();
  const statusBarStyle = useStatusBarStyle();

  const [fullName, setFullName] = useState("");
  const [studentNumber, setStudentNumber] = useState("");
  const [currentRole, setCurrentRole] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [showPassword, setShowPassword] = useState(false);

  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(true);
  const [attendancePage, setAttendancePage] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [presentCount, setPresentCount] = useState(0);
  const [lateCount, setLateCount] = useState(0);

  const [newPassword, setNewPassword] = useState("");
  const [resetting, setResetting] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [openPanel, setOpenPanel] = useState<"profile" | "security" | null>(
    null,
  );

  const [error, setError] = useState("");
  const [studentSections, setStudentSections] = useState<
    { id: string; name: string }[]
  >([]);

  useEffect(() => {
    if (!id) return;
    loadProfile();
    loadSections();
    loadSummary();
  }, [id]);

  useEffect(() => {
    if (!id) return;
    loadAttendance();
  }, [id, attendancePage]);

  const loadProfile = async () => {
    const { data } = await supabase
      .from("profiles")
      .select("full_name, student_number, role")
      .eq("id", id)
      .single();

    if (data) {
      setFullName(data.full_name ?? "");
      setStudentNumber(data.student_number ?? "");
      setCurrentRole(data.role ?? "");
    }
  };

  const assignRole = async (newRole: string) => {
    setError("");
    const { error: updateError } = await supabase
      .from("profiles")
      .update({ role: newRole })
      .eq("id", id);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setCurrentRole(newRole);
    logAction("profile_updated", {
      tableName: "profiles",
      recordId: id as string,
      description: `Changed ${fullName} role to ${newRole}`,
    });
  };

  const loadSections = async () => {
    if (!id) return;
    const { data } = await supabase
      .from("section_enrollments")
      .select("sections(id, name)")
      .eq("student_id", id);

    const names: { id: string; name: string }[] = (data ?? [])
      .map((e: any) => e.sections)
      .filter(Boolean);
    setStudentSections(names);
  };

  const loadAttendance = async () => {
    setLoadingRecords(true);
    const { from, to } = getRange(attendancePage);

    const { data } = await supabase
      .from("attendance")
      .select("id, status, scanned_at, sessions(subject, room, created_at)")
      .eq("student_id", id)
      .order("scanned_at", { ascending: false })
      .range(from, to + 1);

    const rows = (data ?? []).slice(0, PAGE_SIZE);
    setRecords(rows as any);
    setHasNext(rows.length === PAGE_SIZE);
    setLoadingRecords(false);
  };

  const loadSummary = async () => {
    if (!id) return;
    const [{ count: present }, { count: late }] = await Promise.all([
      supabase
        .from("attendance")
        .select("id", { count: "exact", head: true })
        .eq("student_id", id)
        .eq("status", "present"),
      supabase
        .from("attendance")
        .select("id", { count: "exact", head: true })
        .eq("student_id", id)
        .eq("status", "late"),
    ]);
    setPresentCount(present ?? 0);
    setLateCount(late ?? 0);
  };

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    setError("");

    const { error: saveError } = await supabase
      .from("profiles")
      .update({
        full_name: fullName.trim(),
        student_number: studentNumber.trim(),
      })
      .eq("id", id);

    setSaving(false);
    if (!saveError) {
      setSaved(true);
      logAction("profile_updated", {
        tableName: "profiles",
        recordId: id as string,
        description: `Updated student profile: ${fullName}`,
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
        let message: string = data?.error ?? "Failed to delete account";
        if (fnError && !data?.error) {
          try {
            if (fnError instanceof FunctionsHttpError) {
              const ctx = (await fnError.context.json()) as { error?: string };
              if (ctx?.error) message = ctx.error;
            } else {
              message = fnError.message ?? message;
            }
          } catch {}
        }
        setError(message);
        return;
      }

      logAction("profile_updated", {
        tableName: "profiles",
        recordId: id as string,
        description: `Deleted student account: ${fullName}`,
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
      <Stack.Screen options={{ title: "Student Detail" }} />
      <StatusBar barStyle={statusBarStyle} />
      <View style={styles.header}>
        <BackButton style={styles.backButton} fallbackHref="/admin/students" />
        <Text style={styles.headerTitle}>Student Profile</Text>
        <View style={styles.headerSpacer} />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        {error ? <Text style={styles.errorBanner}>{error}</Text> : null}

        <Text style={[ui.heading, styles.sectionHeading]}>Edit Student</Text>
        <View style={ui.card}>
          <TouchableOpacity
            style={styles.row}
            onPress={() => setOpenPanel("profile")}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Edit student profile"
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

        {studentSections.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Sections</Text>
            <View style={styles.sectionsRow}>
              {studentSections.map((s) => (
                <View key={s.id} style={styles.sectionChip}>
                  <Text style={styles.sectionChipText}>{s.name}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {currentRole === "student" && hasPermission("users:assign_role") && (
          <>
            <Text style={styles.sectionTitle}>Role Assignment</Text>
            <View style={styles.card}>
              <Text style={styles.roleDescription}>
                Promote this student to Student Council Officer. They will gain
                access to scan QR codes at events, view school-wide attendance,
                and create event sessions.
              </Text>
              <TouchableOpacity
                style={styles.promoteBtn}
                onPress={() => assignRole("student_council_officer")}
              >
                <Text style={styles.promoteBtnText}>
                  Promote to Student Council Officer
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}

        {currentRole === "student_council_officer" &&
          hasPermission("users:assign_role") && (
            <>
              <Text style={styles.sectionTitle}>Role Assignment</Text>
              <View style={[styles.card, styles.councilCard]}>
                <Text style={styles.councilBadge}>Student Council Officer</Text>
                <Text style={styles.roleDescription}>
                  This student has elevated permissions for event management and
                  school-wide attendance oversight.
                </Text>
                <TouchableOpacity
                  style={styles.revertBtn}
                  onPress={() => assignRole("student")}
                >
                  <Text style={styles.revertBtnText}>Revert to Student</Text>
                </TouchableOpacity>
              </View>
            </>
          )}

        <Text style={[ui.heading, styles.sectionHeading]}>Reset Password</Text>
        <View style={ui.card}>
          <TouchableOpacity
            style={styles.row}
            onPress={() => setOpenPanel("security")}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Reset student password"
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

        <Text style={styles.sectionTitle}>Danger Zone</Text>
        <View style={styles.card}>
          {!showDeleteConfirm ? (
            <TouchableOpacity
              style={styles.deleteBtn}
              onPress={() => setShowDeleteConfirm(true)}
            >
              <Text style={styles.deleteBtnText}>Delete Account</Text>
            </TouchableOpacity>
          ) : (
            <View style={{ gap: 8 }}>
              <Text style={styles.confirmText}>
                This permanently deletes {fullName}'s account. This cannot be
                undone.
              </Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TouchableOpacity
                  style={[
                    styles.deleteBtn,
                    { flex: 1 },
                    (deleting || isLocked) && styles.saveBtnDisabled,
                  ]}
                  onPress={handleDelete}
                  disabled={deleting || isLocked}
                >
                  <Text style={styles.deleteBtnText}>
                    {deleting ? "Deleting..." : "Confirm Delete"}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setShowDeleteConfirm(false)}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        <Text style={styles.sectionTitle}>Attendance Summary</Text>
        <View style={styles.summaryRow}>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryNumber}>{presentCount}</Text>
            <Text style={styles.summaryLabel}>Present</Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={[styles.summaryNumber, { color: "#F2816B" }]}>
              {lateCount}
            </Text>
            <Text style={styles.summaryLabel}>Late</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Recent Attendance</Text>
        {loadingRecords ? (
          <Text style={styles.empty}>Loading...</Text>
        ) : records.length === 0 ? (
          <Text style={styles.empty}>No attendance records yet</Text>
        ) : (
          records.map((r) => (
            <View key={r.id} style={styles.recordRow}>
              <View>
                <Text style={styles.recordSubject}>
                  {r.sessions?.subject ?? "Unknown"}
                </Text>
                <Text style={styles.recordMeta}>
                  {r.sessions?.room ?? ""} ·{" "}
                  {new Date(r.scanned_at).toLocaleString()}
                </Text>
              </View>
              <Text
                style={[
                  styles.statusBadge,
                  { color: r.status === "late" ? "#F2816B" : "#C8F04D" },
                ]}
              >
                {r.status === "late" ? "Late" : "Present"}
              </Text>
            </View>
          ))
        )}

        <View style={styles.pagerRow}>
          <TouchableOpacity
            style={[
              styles.pagerBtn,
              attendancePage === 0 && styles.pagerBtnDisabled,
            ]}
            onPress={() => setAttendancePage((p) => Math.max(0, p - 1))}
            disabled={attendancePage === 0}
          >
            <Text style={styles.pagerBtnText}>← Previous</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.pagerBtn, !hasNext && styles.pagerBtnDisabled]}
            onPress={() => setAttendancePage((p) => p + 1)}
            disabled={!hasNext}
          >
            <Text style={styles.pagerBtnText}>Next →</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <SettingsPopover
        visible={openPanel === "profile"}
        title="Edit Student"
        onClose={() => setOpenPanel(null)}
      >
        <View style={styles.popoverForm}>
          <Text style={ui.label}>FULL NAME</Text>
          <View style={ui.field}>
            <TextInput
              style={ui.fieldText}
              value={fullName}
              onChangeText={setFullName}
              placeholder="Student full name"
              placeholderTextColor={themeColors.placeholder}
              autoCapitalize="words"
            />
          </View>

          <Text style={ui.label}>SCHOOL ID NO.</Text>
          <View style={ui.field}>
            <TextInput
              style={ui.fieldText}
              value={studentNumber}
              onChangeText={setStudentNumber}
              placeholder="School ID number"
              placeholderTextColor={themeColors.placeholder}
              autoCapitalize="characters"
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
        title="Reset Password"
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
              onPress={() => setShowPassword((prev) => !prev)}
              activeOpacity={0.7}
            >
              <Image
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
  container: { flex: 1, backgroundColor: BG },
  scroll: { padding: 24, gap: 12, paddingBottom: 48 },
  header: {
    height: 72,
    paddingHorizontal: 24,
    backgroundColor: WHITE,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    marginTop: 45,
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
  errorBanner: {
    backgroundColor: "rgba(242,129,107,0.1)",
    borderWidth: 1,
    borderColor: "rgba(242,129,107,0.3)",
    borderRadius: 12,
    padding: 12,
    color: "#F2816B",
    fontSize: 13,
  },
  sectionTitle: {
    color: BLACK,
    fontSize: 14,
    fontWeight: "bold",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginTop: 16,
  },
  sectionHeading: {
    marginTop: 8,
  },
  card: {
    backgroundColor: WHITE,
    borderColor: FADED_BLUE,
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 8,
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
  saveBtnDisabled: { opacity: 0.5 },
  roleDescription: {
    color: "#55596B",
    fontSize: 13,
    lineHeight: 18,
  },
  promoteBtn: {
    backgroundColor: BLUE,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  promoteBtnText: { color: WHITE, fontSize: 14, fontWeight: "800" },
  councilCard: {
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: BG,
  },
  councilBadge: {
    color: BLUE,
    fontSize: 14,
    fontWeight: "700",
  },
  revertBtn: {
    backgroundColor: "rgba(242,129,107,0.15)",
    borderWidth: 1,
    borderColor: "rgba(242,129,107,0.4)",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  revertBtnText: { color: "#F2816B", fontSize: 14, fontWeight: "700" },
  deleteBtn: {
    backgroundColor: "rgba(242,129,107,0.15)",
    borderWidth: 1,
    borderColor: "rgba(242,129,107,0.4)",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  deleteBtnText: { color: "#F2816B", fontSize: 14, fontWeight: "700" },
  cancelBtn: {
    flex: 1,
    backgroundColor: FADED_BLUE,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  cancelBtnText: {
    color: BLUE,
    fontSize: 14,
    fontWeight: "700",
  },
  confirmText: { color: BLACK, fontSize: 13, lineHeight: 18 },
  sectionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 4,
  },
  sectionChip: {
    backgroundColor: FADED_BLUE,
    borderWidth: 1,
    borderColor: BLUE,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  sectionChipText: { color: BLUE, fontSize: 12, fontWeight: "600" },
  summaryRow: { flexDirection: "row", gap: 12 },
  summaryBox: {
    flex: 1,
    backgroundColor: FADED_BLUE,
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
  },
  summaryNumber: { color: "#C8F04D", fontSize: 24, fontWeight: "800" },
  summaryLabel: { color: BLUE, fontSize: 12, marginTop: 4 },
  recordRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: BLACK,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
  },
  recordSubject: { color: WHITE, fontSize: 14, fontWeight: "600" },
  recordMeta: { color: WHITE, fontSize: 12, marginTop: 2 },
  statusBadge: { fontSize: 13, fontWeight: "700" },
  empty: { color: BLACK, fontSize: 13, marginTop: 8 },
  pagerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
  },
  pagerBtn: {
    backgroundColor: BLUE,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  pagerBtnDisabled: { opacity: 0.3 },
  pagerBtnText: { color: BLACK, fontSize: 13, fontWeight: "600" },
});
