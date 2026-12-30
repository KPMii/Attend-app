import { Stack } from "expo-router";
import { useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../../lib/supabase";

import BackButton from "@/components/backButton";
import { useThemedStyles } from "../../lib/theme";

export default function DebugScan() {
  const styles = useThemedStyles(baseStyles);
  const [sessionId, setSessionId] = useState("");
  const [qrData, setQrData] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const addLog = (msg: string) => setLog((prev) => [...prev, msg]);

  const handleTestScan = async () => {
    setLog([]);
    setLoading(true);
    addLog("🔍 Parsing student QR data...");

    try {
      const student = JSON.parse(qrData);
      if (!student || typeof student !== "object" || !student.studentId) {
        throw new Error("Not a student QR payload (missing studentId)");
      }
      addLog(`✅ Parsed student: ${student.studentId}`);
      addLog(`Session: ${sessionId.trim()}`);

      addLog("☁️ Verifying + recording via verify-student...");
      const attendanceId = `att_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      const scannedAt = new Date().toISOString();

      const { data: res, error: fnError } = await supabase.functions.invoke(
        "verify-student",
        {
          body: {
            student,
            sessionId: sessionId.trim(),
            attendance: {
              id: attendanceId,
              session_id: sessionId.trim(),
              scanned_at: scannedAt,
            },
          },
        },
      );
      if (fnError) throw fnError;

      const result = typeof res === "string" ? JSON.parse(res) : res;
      if (result?.valid === false) {
        addLog(`❌ Rejected: ${result.reason}`);
      } else if (result?.valid === true) {
        if (result.duplicate) {
          addLog(`⚠️ Duplicate — already recorded (${result.attendance_id})`);
        } else {
          addLog(`✅ Recorded — status: ${result.status}`);
          addLog(`Attendance ID: ${result.attendance_id}`);
        }
      } else {
        addLog(`Unexpected response: ${JSON.stringify(result)}`);
      }
    } catch (err: any) {
      addLog(`Error: ${err.message ?? "Invalid JSON or unexpected error"}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ title: "Debug Scan (Dev Only)" }} />
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.titleRow}>
          <BackButton
            fallbackHref="/student"
            iconStyle={{ tintColor: "#fff" }}
          />
          <Text style={styles.title}>🧪 Debug Scan</Text>
        </View>
        <Text style={styles.subtitle}>
          Simulate a teacher scan: enter a session ID you own and paste a
          student's personal QR payload. Calls verify-student.
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Session ID (e.g. sess_...)"
          placeholderTextColor="rgba(255,255,255,0.25)"
          value={sessionId}
          onChangeText={setSessionId}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <TextInput
          style={styles.textArea}
          placeholder='{"studentId":"...","signature":"...", ...}'
          placeholderTextColor="rgba(255,255,255,0.25)"
          value={qrData}
          onChangeText={setQrData}
          multiline
          numberOfLines={6}
        />

        <TouchableOpacity
          style={[
            styles.button,
            (!sessionId.trim() || !qrData.trim() || loading) &&
              styles.buttonDisabled,
          ]}
          onPress={handleTestScan}
          disabled={!sessionId.trim() || !qrData.trim() || loading}
        >
          <Text style={styles.buttonText}>
            {loading ? "Running..." : "Simulate Teacher Scan"}
          </Text>
        </TouchableOpacity>

        {log.length > 0 && (
          <View style={styles.logBox}>
            {log.map((line, i) => (
              <Text key={i} style={styles.logLine}>
                {line}
              </Text>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0D0D0D" },
  scroll: { padding: 24, gap: 12 },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  title: { color: "#fff", fontSize: 24, fontWeight: "800" },
  subtitle: { color: "rgba(255,255,255,0.5)", fontSize: 13, marginBottom: 12 },
  input: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: "#fff",
    fontSize: 14,
    fontFamily: "monospace",
  },
  textArea: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 14,
    padding: 14,
    color: "#fff",
    fontSize: 12,
    fontFamily: "monospace",
    minHeight: 140,
    textAlignVertical: "top",
  },
  button: {
    backgroundColor: "#C8F04D",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 8,
  },
  buttonDisabled: { opacity: 0.35 },
  buttonText: { color: "#0D0D0D", fontSize: 15, fontWeight: "800" },
  logBox: {
    backgroundColor: "rgba(255,255,255,0.04)",
    borderRadius: 14,
    padding: 16,
    marginTop: 16,
    gap: 6,
  },
  logLine: { color: "#fff", fontSize: 13, fontFamily: "monospace" },
});
