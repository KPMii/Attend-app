import { useEffect, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthStore } from "../../../../stores/authStore";
import BackButton from "../../../components/backButton";
import OptionPicker from "../../../components/optionPicker";
import { logAction } from "../../../lib/audit";
import { buildSingleCsv, shareCsv } from "../../../lib/csvExport";
import { supabase } from "../../../lib/supabase";
import { colors, font, useThemedStyles, useUi } from "../../../lib/theme";

type Section = { id: string; name: string };
type SessionRow = {
  id: string;
  subject: string;
  created_at: string;
  session_type?: string;
  event_name?: string | null;
};

function formatSessionDate(iso: string) {
  const date = new Date(iso);
  return `${date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
  })} · ${date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

export default function Reports() {
  const styles = useThemedStyles(baseStyles);
  const ui = useUi();
  const role = useAuthStore((s) => s.role);
  const userId = useAuthStore((s) => s.userId);

  const [sections, setSections] = useState<Section[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    null,
  );
  const [ownSessions, setOwnSessions] = useState<SessionRow[]>([]);

  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null,
  );

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch sections for faculty/class reports
  useEffect(() => {
    supabase
      .from("sections")
      .select("id, name")
      .order("name")
      .then(({ data }) => {
        if (data) setSections(data);
      });
  }, []);

  // Fetch own sessions for student council (event sessions without sections)
  useEffect(() => {
    if (role === "student_council_officer" && userId) {
      supabase
        .from("sessions")
        .select("id, subject, created_at, session_type, event_name")
        .eq("faculty_id", userId)
        .eq("session_type", "event")
        .order("created_at", { ascending: false })
        .limit(50)
        .then(({ data }) => {
          if (data) setOwnSessions(data);
        });
    }
  }, [role, userId]);

  useEffect(() => {
    if (!selectedSectionId) return;
    loadSessions();
  }, [selectedSectionId]);

  const loadSessions = async () => {
    const { data } = await supabase
      .from("sessions")
      .select("id, subject, created_at, session_type, event_name")
      .eq("section_id", selectedSectionId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (data) setSessions(data);
    setSelectedSessionId(null);
  };

  // Fetch shared data for both PDF and CSV exports
  const fetchReportData = async () => {
    // Student council officers generate reports for their own event sessions,
    // which have no section — so the section requirement must be skipped.
    const isEvent = role === "student_council_officer";

    if (!selectedSessionId) {
      setError(
        isEvent
          ? "Please select an event session"
          : "Please select a section and session",
      );
      return null;
    }

    if (!isEvent && !selectedSectionId) {
      setError("Please select a section");
      return null;
    }

    const session = isEvent
      ? ownSessions.find((s) => s.id === selectedSessionId)
      : sessions.find((s) => s.id === selectedSessionId);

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

    let sectionName = "";
    let rows: {
      name: string;
      schoolId: string;
      status: string;
      scannedAt: string | null;
    }[] = [];

    if (isEvent) {
      // Event session: no roster — only report the students who actually scanned.
      const studentIds = [...attendanceMap.keys()];
      if (studentIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, full_name, student_number")
          .in("id", studentIds);

        rows = (profiles ?? [])
          .map((p) => ({
            name: p.full_name ?? "Unknown",
            schoolId: p.student_number ?? "—",
            status: attendanceMap.get(p.id)?.status ?? "present",
            scannedAt: attendanceMap.get(p.id)?.scannedAt ?? null,
          }))
          .sort((a, b) => a.name.localeCompare(b.name));
      }
      sectionName = "Event";
    } else {
      sectionName =
        sections.find((s) => s.id === selectedSectionId)?.name ??
        "Unknown Section";

      const { data: roster } = await supabase.rpc("get_section_roster", {
        p_section_id: selectedSectionId,
      });

      rows = (roster ?? [])
        .map((student: any) => ({
          name: student.full_name,
          schoolId: student.student_number,
          status: attendanceMap.get(student.student_id)?.status ?? "absent",
          scannedAt: attendanceMap.get(student.student_id)?.scannedAt ?? null,
        }))
        .sort((a: any, b: any) => a.name.localeCompare(b.name));
    }

    return {
      sectionName,
      subject: isEvent
        ? (session?.event_name ?? session?.subject ?? "Event Session")
        : (session?.subject ?? "Unknown Subject"),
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
      const filename = `attendance_${data.sectionName.replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}`;
      await shareCsv(csv, filename);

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

  // For student council: show own event sessions instead of section picker
  const showSectionPicker = role !== "student_council_officer";

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        <View style={styles.titleRow}>
          <BackButton fallbackHref="/faculty" />
          <View style={styles.titleText}>
            <Text style={styles.title}>Attendance Reports</Text>
            <Text style={styles.subtitle}>Choose what you want to export.</Text>
          </View>
        </View>

        <Text style={[ui.heading, styles.sectionHeading]}>
          {showSectionPicker ? "Section" : "Event Session"}
        </Text>

        <View style={ui.card}>
          {showSectionPicker ? (
            sections.length === 0 ? (
              <Text style={styles.hint}>No sections found.</Text>
            ) : (
              <OptionPicker
                items={sections.map((s) => ({ id: s.id, label: s.name }))}
                selectedId={selectedSectionId}
                onSelect={setSelectedSectionId}
              />
            )
          ) : ownSessions.length === 0 ? (
            <Text style={styles.hint}>
              No event sessions yet. Create one from the QR Generator.
            </Text>
          ) : (
            <OptionPicker
              items={ownSessions.map((s) => ({
                id: s.id,
                label: s.event_name || s.subject,
                meta: formatSessionDate(s.created_at),
              }))}
              selectedId={selectedSessionId}
              onSelect={setSelectedSessionId}
            />
          )}
        </View>

        {showSectionPicker && (
          <>
            <Text style={[ui.heading, styles.sectionHeading]}>Session</Text>

            <View style={ui.card}>
              {!selectedSectionId ? (
                <Text style={styles.hint}>Select a section first.</Text>
              ) : sessions.length === 0 ? (
                <Text style={styles.hint}>
                  No sessions found for this section.
                </Text>
              ) : (
                <OptionPicker
                  items={sessions.map((s) => ({
                    id: s.id,
                    label: s.subject,
                    meta: formatSessionDate(s.created_at),
                  }))}
                  selectedId={selectedSessionId}
                  onSelect={setSelectedSessionId}
                />
              )}
            </View>
          </>
        )}

        {error && <Text style={styles.errorText}>{error}</Text>}

        <TouchableOpacity
          activeOpacity={0.85}
          style={[ui.button, generating && ui.buttonDisabled]}
          onPress={generateReport}
          disabled={generating}
        >
          <Text style={ui.buttonText}>
            {generating ? "Generating..." : "Generate CSV Report"}
          </Text>
        </TouchableOpacity>
      </ScrollView>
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
    paddingTop: 36,
    paddingBottom: 56,
    gap: 12,
  },

  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 4,
    marginTop: 32,
  },

  titleText: {
    flex: 1,
  },

  title: {
    color: colors.ink,
    fontSize: 24,
    fontWeight: "800",
    fontFamily: font,
  },

  subtitle: {
    color: colors.mutedLight,
    fontSize: 13,
    fontFamily: font,
    marginTop: 2,
  },

  hint: {
    color: colors.mutedLight,
    fontSize: 13,
    fontFamily: font,
    marginLeft: 3,
    paddingVertical: 4,
  },

  sectionHeading: {
    marginTop: 8,
  },

  errorText: {
    color: colors.red,
    fontSize: 13,
    fontFamily: font,
    marginLeft: 3,
  },
});
