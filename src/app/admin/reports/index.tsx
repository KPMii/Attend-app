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
import { logAction } from "../../../lib/audit";
import { buildSingleCsv, shareCsv } from "../../../lib/csvExport";
import { supabase } from "../../../lib/supabase";

import BackButton from "@/components/backButton";

type Section = { id: string; name: string };
type SessionRow = { id: string; subject: string; created_at: string };

export default function Reports() {
  const [sections, setSections] = useState<Section[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    null,
  );

  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null,
  );

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from("sections")
      .select("id, name")
      .order("name")
      .then(({ data }) => {
        if (data) setSections(data);
      });
  }, []);

  useEffect(() => {
    if (!selectedSectionId) return;
    loadSessions();
  }, [selectedSectionId]);

  const loadSessions = async () => {
    const { data } = await supabase
      .from("sessions")
      .select("id, subject, created_at")
      .eq("section_id", selectedSectionId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (data) setSessions(data);
    setSelectedSessionId(null);
  };

  const fetchReportData = async () => {
    if (!selectedSectionId) {
      setError("Please select a section");
      return null;
    }
    if (!selectedSessionId) {
      setError("Please select a session");
      return null;
    }

    const sectionName =
      sections.find((s) => s.id === selectedSectionId)?.name ??
      "Unknown Section";

    const session = sessions.find((s) => s.id === selectedSessionId);
    const { data: roster } = await supabase.rpc("get_section_roster", {
      p_section_id: selectedSectionId,
    });
    const { data: attendance } = await supabase
      .from("attendance")
      .select("student_id, status, scanned_at")
      .eq("session_id", selectedSessionId);
    const attendanceMap = new Map(
      (attendance ?? []).map((a) => [
        a.student_id,
        { status: a.status, scannedAt: a.scanned_at },
      ]),
    );
    const rows = (roster ?? [])
      .map((student: any) => ({
        name: student.full_name,
        schoolId: student.student_number,
        status: attendanceMap.get(student.student_id)?.status ?? "absent",
        scannedAt: attendanceMap.get(student.student_id)?.scannedAt ?? null,
      }))
      .sort((a: any, b: any) => a.name.localeCompare(b.name));
    return {
      sectionName,
      subject: session?.subject ?? "Unknown Subject",
      sessionDate: session?.created_at ?? "",
      rows,
    };
  };

  const generateReport = async () => {
    setError(null);
    setGenerating(true);
    try {
      const data = await fetchReportData();
      if (!data) {
        setGenerating(false);
        return;
      }

      const csv = buildSingleCsv(data.rows);
      await shareCsv(
        csv,
        `Attendance:${data.sectionName.replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}`,
      );

      logAction("session_created", {
        description: "Generated CSV single-session report",
      });
    } catch (err) {
      console.error("Report generation error:", err);
      setError("Failed to generate report. Please try again.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.titleRow}>
          <BackButton fallbackHref="/admin" />
          <Text style={styles.title}>Attendance Reports</Text>
        </View>

        <Text style={styles.label}>Section</Text>
        <View style={styles.chipRow}>
          {sections.map((s) => (
            <TouchableOpacity
              key={s.id}
              style={[
                styles.chip,
                selectedSectionId === s.id && styles.chipActive,
              ]}
              onPress={() => setSelectedSectionId(s.id)}
            >
              <Text
                style={[
                  styles.chipText,
                  selectedSectionId === s.id && styles.chipTextActive,
                ]}
              >
                {s.name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {!selectedSectionId ? (
          <Text style={styles.hint}>Select a section first</Text>
        ) : sessions.length === 0 ? (
          <Text style={styles.hint}>No sessions found for this section</Text>
        ) : (
          <View style={styles.sessionList}>
            {sessions.map((s) => (
              <TouchableOpacity
                key={s.id}
                style={[
                  styles.sessionRow,
                  selectedSessionId === s.id && styles.sessionRowActive,
                ]}
                onPress={() => setSelectedSessionId(s.id)}
              >
                <Text style={styles.sessionSubject}>{s.subject}</Text>
                <Text style={styles.sessionDate}>
                  {new Date(s.created_at).toLocaleDateString([], {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}{" "}
                  ·{" "}
                  {new Date(s.created_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {error && <Text style={styles.errorText}>{error}</Text>}

        <TouchableOpacity
          style={[styles.generateBtn, generating && styles.generateBtnDisabled]}
          onPress={generateReport}
          disabled={generating}
        >
          <Text style={styles.generateBtnText}>
            {generating ? "Generating..." : "Generate CSV Report"}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FBFBFF" },
  scroll: { padding: 24, gap: 8, paddingBottom: 48 },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 36,
    marginBottom: 8,
  },
  title: {
    color: "#17181C",
    fontSize: 26,
    fontWeight: "800",
    fontFamily: "Inter_400Regular",
  },
  label: {
    color: "#85899B",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 12,
    textTransform: "uppercase",
    fontFamily: "Inter_400Regular",
  },
  hint: {
    color: "#9A9DA6",
    fontSize: 13,
    marginTop: 4,
    fontFamily: "Inter_400Regular",
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ECECE7",
    backgroundColor: "#FFFFFF",
  },
  chipActive: {
    backgroundColor: "#F0F3FF",
    borderColor: "#305CDE",
  },
  chipText: {
    color: "#85899B",
    fontSize: 13,
    fontWeight: "700",
    fontFamily: "Inter_400Regular",
  },
  chipTextActive: {
    color: "#305CDE",
    fontFamily: "Inter_400Regular",
  },
  sessionList: { gap: 6 },
  sessionRow: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#ECECE7",
  },
  sessionRowActive: {
    borderColor: "#305CDE",
    backgroundColor: "#F0F3FF",
  },
  sessionSubject: {
    color: "#17181C",
    fontSize: 14,
    fontWeight: "700",
    fontFamily: "Inter_400Regular",
  },
  sessionDate: {
    color: "#85899B",
    fontSize: 12,
    marginTop: 2,
    fontFamily: "Inter_400Regular",
  },
  errorText: {
    color: "#C85D4D",
    fontSize: 13,
    marginTop: 12,
    fontFamily: "Inter_400Regular",
  },
  generateBtn: {
    backgroundColor: "#305CDE",
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 24,
  },
  generateBtnDisabled: { opacity: 0.5 },
  generateBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
    fontFamily: "Inter_400Regular",
  },
  formatToggleRow: {
    flexDirection: "row",
    backgroundColor: "#F0F1F6",
    borderRadius: 14,
    padding: 4,
    marginBottom: 8,
  },
  formatToggle: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  formatToggleActive: { backgroundColor: "#305CDE" },
  formatToggleText: {
    color: "#85899B",
    fontSize: 13,
    fontWeight: "700",
    fontFamily: "Inter_400Regular",
  },
  formatToggleTextActive: {
    color: "#FFFFFF",
    fontFamily: "Inter_400Regular",
  },
});
