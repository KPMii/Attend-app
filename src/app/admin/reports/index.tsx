import { useEffect, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import BackButton from "../../../components/backButton";
import OptionPicker from "../../../components/optionPicker";
import { logAction } from "../../../lib/audit";
import { buildSingleCsv, shareCsv } from "../../../lib/csvExport";
import { supabase } from "../../../lib/supabase";
import { colors, font, useThemedStyles, useUi } from "../../../lib/theme";

type Section = { id: string; name: string };
type SessionRow = { id: string; subject: string; created_at: string };

export default function Reports() {
  const styles = useThemedStyles(baseStyles);
  const ui = useUi();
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
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        <View style={styles.titleRow}>
          <BackButton fallbackHref="/admin" />
          <View style={styles.titleText}>
            <Text style={styles.title}>Attendance Reports</Text>
            <Text style={styles.subtitle}>Choose what you want to export.</Text>
          </View>
        </View>

        <Text style={[ui.heading, styles.sectionHeading]}>Section</Text>

        <View style={ui.card}>
          {sections.length === 0 ? (
            <Text style={styles.hint}>No sections found.</Text>
          ) : (
            <OptionPicker
              items={sections.map((s) => ({ id: s.id, label: s.name }))}
              selectedId={selectedSectionId}
              onSelect={setSelectedSectionId}
            />
          )}
        </View>

        <Text style={[ui.heading, styles.sectionHeading]}>Session</Text>

        <View style={ui.card}>
          {!selectedSectionId ? (
            <Text style={styles.hint}>Select a section first.</Text>
          ) : sessions.length === 0 ? (
            <Text style={styles.hint}>No sessions found for this section.</Text>
          ) : (
            <OptionPicker
              items={sessions.map((s) => ({
                id: s.id,
                label: s.subject,
                meta: `${new Date(s.created_at).toLocaleDateString([], {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })} · ${new Date(s.created_at).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}`,
              }))}
              selectedId={selectedSessionId}
              onSelect={setSelectedSessionId}
            />
          )}
        </View>

        {error && <Text style={styles.errorText}>{error}</Text>}

        <TouchableOpacity
          style={[ui.button, generating && ui.buttonDisabled]}
          onPress={generateReport}
          disabled={generating}
          activeOpacity={0.85}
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
    paddingBottom: 48,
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
