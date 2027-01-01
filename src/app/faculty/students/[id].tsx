import { Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { PAGE_SIZE, getRange } from "../../../lib/pagination";
import { supabase } from "../../../lib/supabase";
import { useThemedStyles, useUi } from "../../../lib/theme";

import BackButton from "@/components/backButton";
import { StudentQrPassModal } from "../../../components/studentQrPass";
import { useAuthStore } from "../../../../stores/authStore";

type AttendanceRecord = {
  id: string;
  status: string;
  scanned_at: string;
  sessions: { subject: string; room: string; created_at: string } | null;
};

const BLUE = "#305CDE";
const FADED_BLUE = "#F0F3FF";
const GREEN = "#6D9F24";
const AMBER = "#B07A18";
const BLACK = "#000";
const BG = "#FBFBFF";
const WHITE = "#FFFFFF";
const INK = "#171C2E";
const BORDER = "#F1F1F6";

export default function StudentDetailReadOnly() {
  const styles = useThemedStyles(baseStyles);
  const ui = useUi();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [fullName, setFullName] = useState("");
  const [studentNumber, setStudentNumber] = useState("");
  const [studentSections, setStudentSections] = useState<
    { id: string; name: string }[]
  >([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [presentCount, setPresentCount] = useState(0);
  const [lateCount, setLateCount] = useState(0);
  const [showPassModal, setShowPassModal] = useState(false);
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canIssuePass = hasPermission("qr:pass_issue");

  useEffect(() => {
    if (!id) return;
    loadProfile();
    loadSections();
    loadSummary();
  }, [id]);

  useEffect(() => {
    if (!id) return;
    loadAttendance();
  }, [id, page]);

  const loadProfile = async () => {
    const { data } = await supabase
      .from("profiles")
      .select("full_name, student_number")
      .eq("id", id)
      .single();
    if (data) {
      setFullName(data.full_name ?? "");
      setStudentNumber(data.student_number ?? "");
    }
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
    setLoading(true);
    const { from, to } = getRange(page);

    // "planned" uses the planner's estimate instead of an exact count() over
    // every attendance row of the student; the extra row drives "Next".
    const { data, count } = await supabase
      .from("attendance")
      .select("id, status, scanned_at, sessions(subject, room, created_at)", {
        count: "planned",
      })
      .eq("student_id", id)
      .order("scanned_at", { ascending: false })
      .range(from, to + 1);

    const rows = (data ?? []).slice(0, PAGE_SIZE);
    setRecords(rows as any);
    setHasNext(rows.length === PAGE_SIZE);
    setTotalCount(count ?? 0);
    setLoading(false);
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

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ title: "Student Detail" }} />

      <View style={styles.header}>
        <BackButton
          style={styles.backButton}
          fallbackHref="/faculty/students"
        />

        <Text style={styles.headerTitle}>Student Profile</Text>

        <View style={styles.headerSpacer} />
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        <View style={styles.profileCard}>
          <Text style={styles.studentName}>{fullName || "—"}</Text>
          <View style={styles.metaRow}>
            <Text style={styles.meta}>School ID: {studentNumber || "—"}</Text>
          </View>
          <Text style={styles.hint}>
            Contact your admin to edit this record.
          </Text>
        </View>

        <Text style={ui.heading}>QR Pass</Text>
        <View style={ui.card}>
          <Text style={styles.passHint}>
            Download a printable QR pass that records attendance and can be
            revoked by an admin.
          </Text>
          {canIssuePass ? (
            <TouchableOpacity
              style={ui.button}
              onPress={() => setShowPassModal(true)}
            >
              <Text style={ui.buttonText}>Download QR Pass</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {studentSections.length > 0 && (
          <>
            <View style={styles.listHeader}>
              <Text style={styles.listTitle}>Sections</Text>
              <Text style={styles.listCount}>{studentSections.length}</Text>
            </View>
            <View style={styles.sectionsRow}>
              {studentSections.map((s) => (
                <View key={s.id} style={styles.sectionChip}>
                  <Text style={styles.sectionChipText}>{s.name}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        <View style={styles.summaryRow}>
          <View style={styles.summaryBox}>
            <Text style={[styles.summaryNumber, styles.present]}>
              {presentCount}
            </Text>
            <Text style={styles.summaryLabel}>Present</Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={[styles.summaryNumber, styles.late]}>{lateCount}</Text>
            <Text style={styles.summaryLabel}>Late</Text>
          </View>
        </View>

        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>Recent Attendance</Text>
          <Text style={styles.listCount}>{totalCount}</Text>
        </View>

        {loading ? (
          <Text style={styles.empty}>Loading...</Text>
        ) : records.length === 0 ? (
          <Text style={styles.empty}>No attendance records yet</Text>
        ) : (
          <View style={styles.list}>
            {records.map((r, index) => {
              const statusColor = r.status === "late" ? AMBER : GREEN;
              return (
                <View
                  key={r.id}
                  style={[
                    styles.row,
                    index === records.length - 1 && styles.lastRow,
                  ]}
                >
                  <View style={styles.recordInfo}>
                    <Text style={styles.recordSubject}>
                      {r.sessions?.subject ?? "Unknown"}
                    </Text>
                    <Text style={styles.recordMeta}>
                      {r.sessions?.room ?? ""} ·{" "}
                      {new Date(r.scanned_at).toLocaleString()}
                    </Text>
                  </View>
                  <View style={styles.status}>
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: statusColor },
                      ]}
                    />
                    <Text style={[styles.statusText, { color: statusColor }]}>
                      {r.status === "late" ? "Late" : "Present"}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <View style={styles.pagerRow}>
          <TouchableOpacity
            style={[styles.pagerBtn, page === 0 && styles.pagerBtnDisabled]}
            onPress={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
          >
            <Text style={styles.pagerBtnText}>← Previous</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.pagerBtn, !hasNext && styles.pagerBtnDisabled]}
            onPress={() => setPage((p) => p + 1)}
            disabled={!hasNext}
          >
            <Text style={styles.pagerBtnText}>Next →</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <StudentQrPassModal
        visible={showPassModal}
        studentId={id}
        title="Student QR Pass"
        onClose={() => setShowPassModal(false)}
      />
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG },
  scroll: { padding: 20, gap: 12, paddingBottom: 40 },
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
  profileCard: {
    backgroundColor: "#FFFFFF",
    marginTop: 24,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#ECECE7",
  },
  studentName: {
    color: "#17181C",
    fontSize: 21,
    fontWeight: "800",
    letterSpacing: -0.3,
    marginBottom: 9,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  meta: {
    color: "#85899B",
    fontSize: 12,
  },
  hint: {
    color: "#9A9DA6",
    fontSize: 11,
    marginTop: 10,
    fontStyle: "italic",
  },
  passHint: {
    color: "#55596B",
    fontSize: 13,
    lineHeight: 18,
  },

  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 9,
    marginTop: 12,
  },
  listTitle: {
    color: "#17181C",
    fontSize: 15,
    fontWeight: "700",
  },
  listCount: {
    color: "#85899B",
    fontSize: 12,
  },

  sectionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 4,
  },
  sectionChip: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECECE7",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  sectionChipText: { color: "#25262B", fontSize: 12, fontWeight: "600" },

  summaryRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
    marginBottom: 12,
  },
  summaryBox: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: "#ECECE7",
    alignItems: "center",
  },
  summaryNumber: {
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 2,
  },
  summaryLabel: {
    color: "#85899B",
    fontSize: 11,
  },
  present: { color: GREEN },
  late: { color: AMBER },

  list: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#ECECE7",
  },
  row: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0EC",
  },
  lastRow: {
    borderBottomWidth: 0,
  },
  recordInfo: {
    flex: 1,
  },
  recordSubject: {
    color: "#25262B",
    fontSize: 13,
    fontWeight: "600",
  },
  recordMeta: {
    color: "#9A9DA6",
    fontSize: 11,
    marginTop: 3,
  },
  status: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginLeft: 10,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },
  empty: {
    color: "#9A9DA6",
    fontSize: 12,
    textAlign: "center",
    marginTop: 40,
  },

  pagerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 16,
  },
  pagerBtn: {
    backgroundColor: FADED_BLUE,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  pagerBtnDisabled: { opacity: 0.35 },
  pagerBtnText: { color: BLUE, fontSize: 13, fontWeight: "700" },
});
