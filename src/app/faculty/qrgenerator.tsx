import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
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
import { useAuthStore } from "../../../stores/authStore";
import { logAction } from "../../lib/audit";
import {
  cacheSections,
  cacheSubjects,
  getCachedSections,
  getCachedSubjects,
  getLocalSession,
  markSynced,
  saveSession,
} from "../../lib/db";
import { supabase } from "../../lib/supabase";
import { useNavigationLock } from "../../lib/useNavigationLock";

import BackButton from "@/components/backButton";

async function saveSessionToLocal(session: SessionDraft) {
  await saveSession({
    id: session.id,
    subject: session.subject,
    room: session.room,
    faculty_id: session.facultyId,
    token: session.token,
    created_at: session.createdAt,
    expires_at: session.expiresAt,
    role: session.role,
    late_threshold_minutes: session.lateThresholdMinutes,
    session_type: session.sessionType,
    event_name: session.eventName,
    section_id: session.sectionId,
    subject_id: session.subjectId,
    school_id: session.schoolId,
  });
  console.log("[SQLite] Save session locally:", session);
}

async function syncSessionToSupabase(session: SessionDraft) {
  const { error } = await supabase.from("sessions").upsert({
    id: session.id,
    subject: session.subject,
    subject_id: session.subjectId,
    room: session.room,
    section_id: session.sectionId,
    faculty_id: session.facultyId,
    token: session.token,
    created_at: session.createdAt,
    expires_at: session.expiresAt,
    role: session.role,
    late_threshold_minutes: session.lateThresholdMinutes,
    session_type: session.sessionType,
    event_name: session.eventName,
    school_id: session.schoolId,
  });
  if (error) throw error;
  await markSynced("sessions", session.id);
  console.log("[Supabase] Sync session online:", session);
}

type SessionType = "class" | "event";

type SessionDraft = {
  id: string;
  subject: string;
  subjectId: string | null;
  room: string;
  sectionId: string | null;
  schoolId: string | null;
  facultyId: string;
  token: string;
  createdAt: string;
  expiresAt: string;
  role: "faculty";
  lateThresholdMinutes: number;
  sessionType: SessionType;
  eventName: string | null;
};

function generateToken() {
  return Math.random().toString(36).substring(2, 10).toUpperCase();
}

function generateSessionId() {
  return `sess_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
}

export default function QRGenerator() {
  const router = useRouter();
  const { guard, isLocked } = useNavigationLock();
  const { resume } = useLocalSearchParams<{ resume?: string }>();
  const role = useAuthStore((s) => s.role);
  const isStudentCouncil = role === "student_council_officer";

  const [sessionType, setSessionType] = useState<SessionType>(
    isStudentCouncil ? "event" : "class",
  );
  const [eventName, setEventName] = useState("");

  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(
    null,
  );
  const [sections, setSections] = useState<
    { id: string; name: string; room: string | null }[]
  >([]);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    null,
  );

  const [selectDropDownSubjects, setSelectDropDownSubjects] = useState(false);
  const [selectDropDownSections, setSelectdropDownSections] = useState(false);

  const [eventRoom, setEventRoom] = useState("");
  const [sessionId] = useState(generateSessionId());
  const [syncStatus, setSyncStatus] = useState<
    "idle" | "syncing" | "synced" | "offline"
  >("idle");

  const selectedSubjectName =
    subjects.find((s) => s.id === selectedSubjectId)?.name ?? "";
  const selectedSection = sections.find((s) => s.id === selectedSectionId);
  const selectedSectionName = selectedSection?.name ?? "";
  const selectedRoomName = selectedSection?.room ?? "";

  useEffect(() => {
    let cancelled = false;

    // 1) Show cached subjects/sections immediately (works offline).
    (async () => {
      try {
        const [cachedSubjects, cachedSections] = await Promise.all([
          getCachedSubjects(),
          getCachedSections(),
        ]);
        if (cancelled) return;
        if (cachedSubjects.length) setSubjects(cachedSubjects);
        if (cachedSections.length) setSections(cachedSections);
      } catch (err) {
        console.log("[Catalog] Read cache failed:", err);
      }
    })();

    // 2) Refresh from the network and update the cache when online.
    (async () => {
      try {
        const [{ data: subjectsData }, { data: sectionsData }] =
          await Promise.all([
            supabase.from("subjects").select("id, name").order("name"),
            supabase.from("sections").select("id, name, room").order("name"),
          ]);

        if (cancelled) return;

        if (subjectsData?.length) {
          setSubjects(subjectsData);
          cacheSubjects(subjectsData).catch(() => {});
        }
        if (sectionsData?.length) {
          setSections(sectionsData);
          cacheSections(sectionsData).catch(() => {});
        }
      } catch (err) {
        console.log("[Catalog] Fetch failed (offline?), using cache:", err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Pre-fill from resumed session (local first so it works offline)
  useEffect(() => {
    if (!resume) return;

    const apply = (data: {
      subject: string;
      room: string;
      event_name: string | null;
      session_type: string | null;
      section_id: string | null;
    }) => {
      setSessionType((data.session_type as SessionType) || "event");
      if (data.session_type === "event") {
        setEventName(data.event_name || data.subject);
        setEventRoom(data.room);
        setSelectedSectionId(data.section_id || null);
      }
    };

    (async () => {
      const local = await getLocalSession(resume).catch(() => null);
      if (local) apply(local);

      try {
        const { data } = await supabase
          .from("sessions")
          .select("subject, room, event_name, session_type, section_id")
          .eq("id", resume)
          .single();
        if (data) apply(data);
      } catch (err) {
        console.log("[Resume] Remote fetch failed, using local:", err);
      }
    })();
  }, [resume]);

  const buildSession = (t: string): SessionDraft => {
    const { userId, schoolId } = useAuthStore.getState();
    const facultyId = userId ?? "unknown";

    // Session timing is fixed: a 60-minute window with a 10-minute late cutoff.
    const SESSION_DURATION_MINUTES = 60;
    const LATE_THRESHOLD_MINUTES = 10;

    const createdAt = new Date().toISOString();
    const expiresAt = new Date(
      Date.now() + SESSION_DURATION_MINUTES * 60 * 1000,
    ).toISOString();

    if (sessionType === "event") {
      return {
        id: sessionId,
        subject: eventName,
        subjectId: null,
        room: eventRoom,
        sectionId: selectedSectionId,
        facultyId,
        token: t,
        createdAt,
        expiresAt,
        role: "faculty",
        lateThresholdMinutes: LATE_THRESHOLD_MINUTES,
        sessionType: "event",
        eventName,
        schoolId,
      };
    }

    return {
      id: sessionId,
      subject: selectedSubjectName,
      subjectId: selectedSubjectId,
      room: selectedRoomName,
      sectionId: selectedSectionId,
      facultyId,
      token: t,
      createdAt,
      expiresAt,
      role: "faculty",
      lateThresholdMinutes: LATE_THRESHOLD_MINUTES,
      sessionType: "class",
      eventName: null,
      schoolId,
    };
  };

  const startSession = () =>
    guard(async () => {
      const session = buildSession(generateToken());
      setSyncStatus("syncing");

      // Persist the session locally first so the scanner works offline.
      await saveSessionToLocal(session);

      try {
        await syncSessionToSupabase(session);
        setSyncStatus("synced");
        logAction("session_created", {
          tableName: "sessions",
          recordId: session.id,
          description:
            sessionType === "event"
              ? `Started event: ${eventName}`
              : `Started ${selectedSubjectName} in ${selectedSectionName}`,
        });
      } catch {
        setSyncStatus("offline");
      }

      // Hand off to the scanner, which records attendance by scanning each
      // student's personal QR code.
      router.push({
        pathname: "/faculty/scanner",
        params: {
          sessionId: session.id,
          session: JSON.stringify(session),
        },
      });
    });

  const syncColor =
    syncStatus === "synced"
      ? "#C8F04D"
      : syncStatus === "syncing"
        ? "#F2C14E"
        : syncStatus === "offline"
          ? "#F2816B"
          : "rgba(255,255,255,0.2)";

  const syncLabel =
    syncStatus === "synced"
      ? "● Synced to Database"
      : syncStatus === "syncing"
        ? "○ Syncing..."
        : syncStatus === "offline"
          ? "● Offline queued"
          : "○ Not started";

  const canStart =
    sessionType === "class"
      ? !!selectedSubjectId && !!selectedSectionId
      : !!eventName.trim() && !!eventRoom.trim();

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="light-content" />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={[styles.syncPill, { borderColor: syncColor + "55" }]}>
            <Text style={[styles.syncText, { color: syncColor }]}>
              {syncLabel}
            </Text>
          </View>
        </View>

        <View style={styles.smallHeader}>
          <View style={styles.smallHeaderRow}>
            <BackButton
              fallbackHref={
                isStudentCouncil ? "/faculty/student-council" : "/faculty"
              }
            />
            <Text style={styles.InitialTitle}>Set up your session</Text>
          </View>
          <Text style={styles.InitialSub}>
            Configure details before starting.
          </Text>
        </View>

        <View style={styles.form}>
          <View style={styles.typeToggleRow}>
            {!isStudentCouncil && (
              <TouchableOpacity
                style={[
                  styles.typeToggle,
                  sessionType === "class" && styles.typeToggleActive,
                ]}
                onPress={() => setSessionType("class")}
              >
                <Text
                  style={[
                    styles.typeToggleText,
                    sessionType === "class" && styles.typeToggleTextActive,
                  ]}
                >
                  Class
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[
                styles.typeToggle,
                sessionType === "event" && styles.typeToggleActive,
              ]}
              onPress={() => setSessionType("event")}
            >
              <Text
                style={[
                  styles.typeToggleText,
                  sessionType === "event" && styles.typeToggleTextActive,
                ]}
              >
                Event
              </Text>
            </TouchableOpacity>
          </View>
          {sessionType === "class" ? (
            <>
              <View style={styles.subjectHeaderRow}>
                <Text style={styles.label}>Subject</Text>
              </View>

              {subjects.length === 0 ? (
                <Text style={styles.noSubjectsText}>No subjects yet...</Text>
              ) : (
                <View style={styles.subjectChipRow}>
                  <TouchableOpacity
                    style={[
                      styles.selectBox,
                      selectDropDownSubjects && styles.selectBoxOpen,
                    ]}
                    onPress={() =>
                      setSelectDropDownSubjects(!selectDropDownSubjects)
                    }
                    activeOpacity={0.7}
                  >
                    <Text
                      style={
                        selectedSubjectId
                          ? styles.selectBoxText
                          : styles.selectBoxPlaceholder
                      }
                    >
                      {subjects.find((s) => s.id === selectedSubjectId)?.name ??
                        "Select Subject"}
                    </Text>
                    <Text style={styles.selectBoxCaret}>
                      {selectDropDownSubjects ? "▲" : "▼"}
                    </Text>
                  </TouchableOpacity>

                  {selectDropDownSubjects && (
                    <View style={styles.subjectChipRow}>
                      {subjects.map((s) => (
                        <TouchableOpacity
                          key={s.id}
                          onPress={() => {
                            setSelectedSubjectId(s.id);
                            setSelectDropDownSubjects(false);
                          }}
                          style={[
                            styles.chip,
                            selectedSubjectId === s.id && styles.chipActive,
                          ]}
                        >
                          <Text style={styles.chipText}>{s.name}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              )}
            </>
          ) : (
            <>
              <Text style={styles.label}>Event Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Foundation Day"
                placeholderTextColor="#777070"
                value={eventName}
                onChangeText={setEventName}
              />

              <Text style={styles.label}>Location</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Main Gymnasium"
                placeholderTextColor="#777070"
                value={eventRoom}
                onChangeText={setEventRoom}
              />
            </>
          )}
          <View style={styles.subjectHeaderRow}>
            <Text style={styles.label}>
              Section
              {sessionType === "event" ? (
                <Text style={styles.optionalLabel}> (optional)</Text>
              ) : null}
            </Text>
          </View>
          {sections.length === 0 ? (
            <Text style={styles.noSubjectsText}>No sections yet...</Text>
          ) : (
            <View style={styles.subjectChipRow}>
              <TouchableOpacity
                style={[
                  styles.selectBox,
                  selectDropDownSections && styles.selectBoxOpen,
                ]}
                onPress={() =>
                  setSelectdropDownSections(!selectDropDownSections)
                }
                activeOpacity={0.7}
              >
                <Text
                  style={
                    selectedSectionId
                      ? styles.selectBoxText
                      : styles.selectBoxPlaceholder
                  }
                >
                  {sections.find((s) => s.id === selectedSectionId)?.name ??
                    "Select sections"}
                </Text>
                <Text style={styles.selectBoxCaret}>
                  {selectDropDownSections ? "▲" : "▼"}
                </Text>
              </TouchableOpacity>

              {selectDropDownSections && (
                <View style={styles.subjectChipRow}>
                  {sections.map((s) => (
                    <TouchableOpacity
                      key={s.id}
                      onPress={() => {
                        setSelectedSectionId(s.id);
                        setSelectdropDownSections(false);
                      }}
                      style={[
                        styles.chip,
                        selectedSectionId === s.id && styles.chipActive,
                      ]}
                    >
                      <Text style={styles.chipText}>{s.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          )}
          {sessionType === "class" && selectedSection && (
            <Text style={styles.roomHint}>Room: {selectedRoomName || "—"}</Text>
          )}
          <TouchableOpacity
            style={[
              styles.startBtn,
              (!canStart || isLocked) && styles.startBtnDisabled,
            ]}
            onPress={startSession}
            disabled={!canStart || isLocked}
          >
            <Text style={styles.startBtnText}>Start Session</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const Black = "#000";
const Gray = "#6B7280";
const White = "#ffffff";
const BackgroundColor = "#F0F3FF";
const Blue = "#305CDE";

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BackgroundColor },
  scroll: { paddingHorizontal: 24, paddingBottom: 48 },
  header: { paddingTop: 32, paddingBottom: 8, gap: 4 },
  smallHeader: { gap: 4 },
  smallHeaderRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerSub: { color: "rgba(255,255,255,0.4)", fontSize: 14 },
  InitialTitle: {
    color: Black,
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -1,
  },
  InitialSub: {
    color: Gray,
    marginLeft: 48,
    fontSize: 14,
    fontWeight: "medium",
    letterSpacing: -1,
    paddingBottom: 32,
  },
  syncPill: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 24,
  },
  syncText: { fontSize: 12, fontWeight: "600" },
  form: { gap: 8 },
  typeToggleRow: {
    flexDirection: "row",
    backgroundColor: "#F0F3FF",
    borderRadius: 16,
    padding: 4,
    marginBottom: 8,
  },
  typeToggle: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 16,
    alignItems: "center",
  },
  typeToggleActive: { backgroundColor: Blue },
  typeToggleText: {
    color: "#6B7280",
    fontSize: 13,
    fontWeight: "700",
  },
  typeToggleTextActive: { color: White },
  label: {
    color: Black,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.5,
    marginTop: 8,
    textTransform: "uppercase",
  },
  subjectHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
  },
  manageLink: { color: White, fontSize: 12, fontWeight: "700" },
  noSubjectsCard: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
  },
  noSubjectsText: { color: Black, fontSize: 13 },
  subjectChipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  selectBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: White,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 14,
    paddingHorizontal: 120,
    paddingVertical: 9,
    marginTop: 6,
  },
  selectBoxOpen: { borderColor: Blue },
  selectBoxText: { color: Black, fontSize: 15, fontWeight: "600" },
  selectBoxPlaceholder: { color: Gray, fontSize: 15, fontWeight: "600" },
  selectBoxCaret: { color: Gray, fontSize: 12 },
  roomHint: { color: "rgba(255,255,255,0.4)", fontSize: 12, marginTop: 4 },
  optionalLabel: { color: "rgba(255,255,255,0.3)", fontSize: 12 },
  eventHint: {
    color: Black,
    fontSize: 12,
    marginTop: 4,
    fontStyle: "italic",
  },
  input: {
    backgroundColor: White,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 8,
    color: Black,
    fontSize: 15,
  },
  inputDuration: {
    backgroundColor: BackgroundColor,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 8,
    color: Black,
    fontSize: 15,
  },
  startBtn: {
    backgroundColor: Blue,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 16,
  },
  startBtnDisabled: { opacity: 0.35 },
  startBtnText: { color: White, fontSize: 16, fontWeight: "800" },
  lateCard: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 18,
    padding: 18,
    gap: 14,
    marginTop: 8,
  },
  lateCardHeader: {
    textAlignVertical: "auto",
    alignItems: "center",
  },
  lateCardTitle: {
    color: Black,
    fontSize: 13,
    fontWeight: "600",
  },
  lateCardValue: { color: Black, fontSize: 16, fontWeight: "800" },
  chipRow: { flexDirection: "row", gap: 8 },
  chip: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: White,
    alignItems: "center",
  },
  chipActive: {
    backgroundColor: BackgroundColor,
    borderColor: Blue,
  },
  chipText: {
    color: Black,
    fontSize: 13,
    fontWeight: "700",
  },
  lateCardHint: {
    color: "rgba(255,255,255,0.3)",
    fontSize: 11,
    lineHeight: 15,
  },
  activeSession: { gap: 24, alignItems: "center" },
  sessionInfo: {
    width: "100%",
    backgroundColor: White,
    borderRadius: 18,
    padding: 18,
    gap: 4,
  },
  sessionSubject: { color: "#000", fontSize: 18, fontWeight: "700" },
  sessionRoom: { color: Black, fontSize: 14 },
  sessionSettings: {
    backgroundColor: White,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    padding: 18,
    marginTop: 8,
    flex: 1,
  },
  sessionMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
  },
  sessionMetaText: { color: Black, fontSize: 13 },
  sessionTimer: {
    color: Black,
    fontSize: 18,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  qrCard: {
    backgroundColor: "#000",
    borderRadius: 24,
    padding: 20,
    alignItems: "center",
    gap: 14,
    shadowColor: "#fff",
    shadowOpacity: 0.15,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 0 },
  },
  qrInner: { borderRadius: 8, overflow: "hidden" },
  qrHint: {
    color: "rgba(255,255,255,0.6)",
    fontSize: 12,
    textAlign: "center",
  },
  countdownRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
    backgroundColor: Blue,
    borderRadius: 20,
    padding: 20,
    width: "100%",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
  },
  countdownInfo: { flex: 1, gap: 4 },
  countdownLabel: { color: Black, fontSize: 13 },
  rotationCount: { color: "#fff", fontSize: 18, fontWeight: "700" },
  tokenText: {
    color: Black,
    fontSize: 11,
    fontFamily: "monospace",
  },
  stopBtn: {
    width: "100%",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(242,129,107,0.4)",
    paddingVertical: 14,
    alignItems: "center",
  },
  stopBtnText: { color: "#F2816B", fontSize: 15, fontWeight: "700" },
});
