import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthStore } from "../../../stores/authStore";
import BackButton from "../../components/backButton";
import OptionPicker from "../../components/optionPicker";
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
import {
  colors,
  font,
  useThemeColors,
  useThemedStyles,
  useUi,
} from "../../lib/theme";
import { useNavigationLock } from "../../lib/useNavigationLock";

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
  const styles = useThemedStyles(baseStyles);
  const themeColors = useThemeColors();
  const ui = useUi();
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

  const [showSubjectOptions, setShowSubjectOptions] = useState(false);
  const [showSectionOptions, setShowSectionOptions] = useState(false);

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
        const schoolId = useAuthStore.getState().schoolId;
        const subjectsQuery = supabase.from("subjects").select("id, name");
        const sectionsQuery = supabase
          .from("sections")
          .select("id, name, room");

        const [{ data: subjectsData }, { data: sectionsData }] =
          await Promise.all([
            (schoolId
              ? subjectsQuery.eq("school_id", schoolId)
              : subjectsQuery
            ).order("name"),
            (schoolId
              ? sectionsQuery.eq("school_id", schoolId)
              : sectionsQuery
            ).order("name"),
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

  const syncTone =
    syncStatus === "synced"
      ? colors.success
      : syncStatus === "syncing"
        ? colors.blue
        : syncStatus === "offline"
          ? colors.red
          : colors.mutedLight;

  const syncLabel =
    syncStatus === "synced"
      ? "Synced to database"
      : syncStatus === "syncing"
        ? "Syncing..."
        : syncStatus === "offline"
          ? "Offline queued"
          : "Not started";

  const canStart =
    sessionType === "class"
      ? !!selectedSubjectId && !!selectedSectionId
      : !!eventName.trim() && !!eventRoom.trim();

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.titleRow}>
          <BackButton
            fallbackHref={
              isStudentCouncil ? "/faculty/student-council" : "/faculty"
            }
          />
          <View style={styles.titleText}>
            <Text style={styles.title}>Set up your session</Text>
            <Text style={styles.subtitle}>
              Configure details before starting.
            </Text>
          </View>
        </View>

        <View style={styles.typeToggleRow}>
          {!isStudentCouncil && (
            <TouchableOpacity
              style={[
                styles.typeToggle,
                sessionType === "class" && styles.typeToggleActive,
              ]}
              onPress={() => setSessionType("class")}
              activeOpacity={0.85}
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
            activeOpacity={0.85}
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

        <Text style={[ui.heading]}>
          {sessionType === "class" ? "Class details" : "Event details"}
        </Text>

        <View style={ui.card}>
          {sessionType === "class" ? (
            <>
              <Text style={ui.label}>Subject</Text>

              {subjects.length === 0 ? (
                <Text style={styles.hint}>No subjects yet...</Text>
              ) : (
                <>
                  <TouchableOpacity
                    style={[
                      styles.selectField,
                      showSubjectOptions && styles.selectFieldOpen,
                    ]}
                    onPress={() => setShowSubjectOptions((prev) => !prev)}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={
                        selectedSubjectName
                          ? styles.selectValue
                          : styles.selectPlaceholder
                      }
                      numberOfLines={1}
                    >
                      {selectedSubjectName || "Select Subject"}
                    </Text>
                    <Text style={styles.selectCaret}>
                      {showSubjectOptions ? "▲" : "▼"}
                    </Text>
                  </TouchableOpacity>

                  {showSubjectOptions && (
                    <OptionPicker
                      items={subjects.map((s) => ({
                        id: s.id,
                        label: s.name,
                      }))}
                      selectedId={selectedSubjectId}
                      onSelect={(id) => {
                        setSelectedSubjectId(id);
                        setShowSubjectOptions(false);
                      }}
                    />
                  )}
                </>
              )}
            </>
          ) : (
            <>
              <Text style={ui.label}>Event Name</Text>
              <View style={ui.field}>
                <TextInput
                  style={ui.fieldText}
                  placeholder="e.g. Foundation Day"
                  placeholderTextColor={themeColors.mutedLight}
                  value={eventName}
                  onChangeText={setEventName}
                />
              </View>

              <Text style={ui.label}>Location</Text>
              <View style={ui.field}>
                <TextInput
                  style={ui.fieldText}
                  placeholder="e.g. Main Gymnasium"
                  placeholderTextColor={themeColors.mutedLight}
                  value={eventRoom}
                  onChangeText={setEventRoom}
                />
              </View>
            </>
          )}

          <Text style={ui.label}>
            Section{sessionType === "event" ? " (optional)" : ""}
          </Text>

          {sections.length === 0 ? (
            <Text style={styles.hint}>No sections yet...</Text>
          ) : (
            <>
              <TouchableOpacity
                style={[
                  styles.selectField,
                  showSectionOptions && styles.selectFieldOpen,
                ]}
                onPress={() => setShowSectionOptions((prev) => !prev)}
                activeOpacity={0.75}
              >
                <Text
                  style={
                    selectedSection
                      ? styles.selectValue
                      : styles.selectPlaceholder
                  }
                  numberOfLines={1}
                >
                  {selectedSection?.name ?? "Select Section"}
                </Text>
                <Text style={styles.selectCaret}>
                  {showSectionOptions ? "▲" : "▼"}
                </Text>
              </TouchableOpacity>

              {showSectionOptions && (
                <OptionPicker
                  items={sections.map((s) => ({
                    id: s.id,
                    label: s.name,
                    meta: s.room ?? undefined,
                  }))}
                  selectedId={selectedSectionId}
                  onSelect={(id) => {
                    setSelectedSectionId(id);
                    setShowSectionOptions(false);
                  }}
                />
              )}
            </>
          )}

          {sessionType === "class" && selectedSection && (
            <Text style={styles.roomHint}>Room: {selectedRoomName || "—"}</Text>
          )}
        </View>

        <TouchableOpacity
          style={[ui.button, (!canStart || isLocked) && ui.buttonDisabled]}
          onPress={startSession}
          disabled={!canStart || isLocked}
          activeOpacity={0.85}
        >
          <Text style={ui.buttonText}>Start Session</Text>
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

  typeToggleRow: {
    flexDirection: "row",
    gap: 4,
    backgroundColor: colors.fadedBlue,
    borderRadius: 14,
    padding: 4,
  },

  typeToggle: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 11,
    alignItems: "center",
  },

  typeToggleActive: {
    backgroundColor: colors.blue,
    shadowColor: colors.blue,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 7,
    elevation: 4,
  },

  typeToggleText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: "700",
    fontFamily: font,
  },

  typeToggleTextActive: {
    color: colors.white,
  },

  hint: {
    color: colors.mutedLight,
    fontSize: 13,
    fontFamily: font,
    marginLeft: 3,
    paddingVertical: 4,
  },

  selectField: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.fadedBlue,
    borderRadius: 12,
    paddingHorizontal: 15,
    gap: 10,
  },

  selectFieldOpen: {
    borderWidth: 1,
    borderColor: colors.blue,
  },

  selectValue: {
    flex: 1,
    color: colors.ink,
    fontSize: 15,
    fontWeight: "700",
    fontFamily: font,
  },

  selectPlaceholder: {
    flex: 1,
    color: colors.mutedLight,
    fontSize: 15,
    fontFamily: font,
  },

  selectCaret: {
    color: colors.mutedLight,
    fontSize: 11,
  },

  roomHint: {
    color: colors.muted,
    fontSize: 12,
    fontFamily: font,
    marginLeft: 3,
  },
});
