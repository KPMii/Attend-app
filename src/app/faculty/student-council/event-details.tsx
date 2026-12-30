import { supabase } from "@/lib/supabase";
import { Stack, useLocalSearchParams } from "expo-router";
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
import {
  buildSingleCsv,
  buildSingleExcel,
  shareCsv,
  shareExcel,
} from "../../../lib/csvExport";
import { useNavigationLock } from "../../../lib/useNavigationLock";

import BackButton from "@/components/backButton";
import { useThemedStyles } from "../../../lib/theme";

type Row = {
  id: string;
  full_name: string;
  student_number: string | null;
  status: string;
  scannedAt: string;
};

export default function EventDetails() {
  const styles = useThemedStyles(baseStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { push, isLocked } = useNavigationLock();

  const [eventInfo, setEventInfo] = useState<{
    eventName: string;
    room: string;
    createdAt: string;
  } | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    load();
  }, [id]);

  const load = async () => {
    setLoading(true);

    const { data: session } = await supabase
      .from("sessions")
      .select("event_name, room, created_at")
      .eq("id", id)
      .single();

    if (session) {
      setEventInfo({
        eventName: session.event_name,
        room: session.room,
        createdAt: session.created_at,
      });
    }

    const { data: attendance } = await supabase
      .from("attendance")
      .select("student_id, status, scanned_at")
      .eq("session_id", id);

    const studentIds = (attendance ?? []).map((a) => a.student_id);
    let profileMap = new Map<
      string,
      { full_name: string; student_number: string | null }
    >();

    if (studentIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, student_number")
        .in("id", studentIds);

      profileMap = new Map(
        (profiles ?? []).map((p) => [
          p.id,
          { full_name: p.full_name, student_number: p.student_number },
        ]),
      );
    }

    const combined: Row[] = (attendance ?? []).map((a) => ({
      id: a.student_id,
      full_name: profileMap.get(a.student_id)?.full_name ?? "Unknown",
      student_number: profileMap.get(a.student_id)?.student_number ?? null,
      status: a.status,
      scannedAt: a.scanned_at,
    }));

    combined.sort((a, b) => a.full_name.localeCompare(b.full_name));
    setRows(combined);
    setLoading(false);
  };

  const handleExportCsv = async () => {
    const csv = buildSingleCsv(
      rows.map((r) => ({
        name: r.full_name,
        schoolId: r.student_number ?? "",
        status: r.status,
        scannedAt: r.scannedAt,
      })),
    );
    await shareCsv(csv, `event_attendance_${Date.now()}`);
  };

  const handleExportExcel = async () => {
    const html = buildSingleExcel(
      rows.map((r) => ({
        name: r.full_name,
        schoolId: r.student_number ?? "",
        status: r.status,
        scannedAt: r.scannedAt,
      })),
      {
        title: eventInfo?.eventName ?? "Event",
        subtitle: eventInfo?.room,
        date: eventInfo?.createdAt,
      },
    );
    await shareExcel(html, `event_attendance_${Date.now()}`);
  };

  const presentCount = rows.filter((r) => r.status === "present").length;
  const lateCount = rows.filter((r) => r.status === "late").length;

  const statusColor = (s: string) =>
    s === "present" ? "#C8F04D" : s === "late" ? "#F2C14E" : "#F2816B";

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ title: "Event Details" }} />
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <BackButton
          fallbackHref="/faculty/student-council"
          iconStyle={{ tintColor: "#fff" }}
          style={styles.backButton}
        />

        {eventInfo && (
          <View style={styles.headerCard}>
            <Text style={styles.eventTitle}>{eventInfo.eventName}</Text>
            <Text style={styles.eventMeta}>
              {eventInfo.room} ·{" "}
              {new Date(eventInfo.createdAt).toLocaleString()}
            </Text>
          </View>
        )}

        <View style={styles.summaryRow}>
          <View style={styles.summaryBox}>
            <Text style={[styles.summaryNumber, { color: "#C8F04D" }]}>
              {presentCount}
            </Text>
            <Text style={styles.summaryLabel}>Present</Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={[styles.summaryNumber, { color: "#F2C14E" }]}>
              {lateCount}
            </Text>
            <Text style={styles.summaryLabel}>Late</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.resumeBtn}
          disabled={isLocked}
          onPress={() =>
            push({
              pathname: "/faculty/scanner",
              params: { sessionId: id },
            })
          }
        >
          <Text style={styles.resumeBtnText}>🔄 Resume Scan</Text>
        </TouchableOpacity>

        <View style={styles.exportRow}>
          <TouchableOpacity style={styles.exportBtn} onPress={handleExportCsv}>
            <Text style={styles.exportBtnText}>📄 CSV</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.exportBtn}
            onPress={handleExportExcel}
          >
            <Text style={styles.exportBtnText}>📊 Excel</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <Text style={styles.empty}>Loading...</Text>
        ) : rows.length === 0 ? (
          <Text style={styles.empty}>No attendees yet</Text>
        ) : (
          rows.map((r) => (
            <View key={r.id} style={styles.row}>
              <View>
                <Text style={styles.name}>{r.full_name}</Text>
                <Text style={styles.idText}>{r.student_number}</Text>
              </View>
              <Text style={[styles.status, { color: statusColor(r.status) }]}>
                {r.status.charAt(0).toUpperCase() + r.status.slice(1)}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0D0D0D" },
  scroll: { padding: 24, gap: 8, paddingBottom: 48 },
  backButton: { alignSelf: "flex-start", marginBottom: 8 },
  headerCard: {
    backgroundColor: "rgba(255,255,255,0.04)",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  eventTitle: { color: "#fff", fontSize: 20, fontWeight: "800" },
  eventMeta: { color: "rgba(255,255,255,0.4)", fontSize: 13, marginTop: 2 },
  summaryRow: { flexDirection: "row", gap: 12, marginBottom: 16 },
  summaryBox: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
  },
  summaryNumber: { fontSize: 24, fontWeight: "800" },
  summaryLabel: { color: "rgba(255,255,255,0.4)", fontSize: 12, marginTop: 4 },
  resumeBtn: {
    backgroundColor: "rgba(200,240,77,0.12)",
    borderWidth: 1,
    borderColor: "rgba(200,240,77,0.3)",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: 16,
  },
  resumeBtnText: { color: "#C8F04D", fontSize: 14, fontWeight: "700" },
  exportRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  exportBtn: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  exportBtnText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.04)",
    borderRadius: 12,
    padding: 14,
    marginBottom: 6,
  },
  name: { color: "#fff", fontSize: 14, fontWeight: "600" },
  idText: { color: "rgba(255,255,255,0.4)", fontSize: 12 },
  status: { fontSize: 13, fontWeight: "700" },
  empty: { color: "rgba(255,255,255,0.3)", textAlign: "center", marginTop: 40 },
});
