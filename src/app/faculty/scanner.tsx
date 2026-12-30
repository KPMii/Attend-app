import { useCameraPermissions } from "expo-camera";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Linking,
  Modal,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  Vibration,
  View,
} from "react-native";
import { useAuthStore } from "../../../stores/authStore";
import { ExitConfirmationDialog } from "../../components/exitConfirmationDialog";
import { LazyCameraView } from "../../components/lazyCamera";
import { logAction } from "../../lib/audit";
import {
  findAttendance,
  getLocalSession,
  markSynced,
  saveAttendance,
} from "../../lib/db";
import { checkRateLimit, recordAttempt } from "../../lib/rateLimit";
import { supabase } from "../../lib/supabase";
import { useExitConfirmation } from "../../lib/useExitConfirmation";
import { useNavigationLock } from "../../lib/useNavigationLock";

import BackButton from "@/components/backButton";
import { useThemeColors, useThemedStyles } from "../../lib/theme";

const { width } = Dimensions.get("window");
const SCAN_SIZE = width * 0.7;

type ScannerSession = {
  id: string;
  subject: string;
  room: string;
  faculty_id: string;
  token: string;
  created_at: string;
  expires_at: string;
  role: string;
  late_threshold_minutes: number;
  session_type: string | null;
  event_name: string | null;
  section_id: string | null;
  subject_id: string | null;
  school_id: string | null;
};

type StudentQr = {
  kind?: string;
  passId?: string | null;
  studentId: string;
  fullName?: string | null;
  schoolIdNo?: string | null;
  schoolId?: string | null;
  role?: string;
  issuedAt?: string;
  expiresAt?: string | null;
  signature?: string;
};

type FeedbackKind = "success" | "late" | "duplicate" | "offline" | "error";

type Feedback = {
  kind: FeedbackKind;
  title: string;
  detail: string;
};

function normalizeSession(raw: any): ScannerSession | null {
  if (!raw || typeof raw !== "object" || !raw.id) return null;
  return {
    id: String(raw.id),
    subject: raw.subject ?? "",
    room: raw.room ?? "",
    faculty_id: raw.faculty_id ?? raw.facultyId ?? "",
    token: raw.token ?? "",
    created_at: raw.created_at ?? raw.createdAt ?? "",
    expires_at: raw.expires_at ?? raw.expiresAt ?? "",
    role: raw.role ?? "faculty",
    late_threshold_minutes:
      raw.late_threshold_minutes ?? raw.lateThresholdMinutes ?? 10,
    session_type: raw.session_type ?? raw.sessionType ?? null,
    event_name: raw.event_name ?? raw.eventName ?? null,
    section_id: raw.section_id ?? raw.sectionId ?? null,
    subject_id: raw.subject_id ?? raw.subjectId ?? null,
    school_id: raw.school_id ?? raw.schoolId ?? null,
  };
}

function formatTime(totalSecs: number) {
  const secs = Math.max(0, totalSecs);
  const m = Math.floor(secs / 60)
    .toString()
    .padStart(2, "0");
  const s = (secs % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function feedbackForReason(reason: string, name: string): Feedback {
  switch (reason) {
    case "expired":
      return {
        kind: "error",
        title: "QR Expired",
        detail: `${name} needs to refresh their QR code.`,
      };
    case "revoked":
      return {
        kind: "error",
        title: "Pass Revoked",
        detail: `${name}'s QR pass was revoked. Issue a new one.`,
      };
    case "wrong_school":
      return {
        kind: "error",
        title: "Wrong School",
        detail: `${name} belongs to a different school.`,
      };
    case "not_enrolled":
      return {
        kind: "error",
        title: "Not Enrolled",
        detail: `${name} is not enrolled in this section.`,
      };
    case "session_expired":
      return {
        kind: "error",
        title: "Session Ended",
        detail: "Attendance can no longer be recorded.",
      };
    case "session_not_found":
      return {
        kind: "error",
        title: "Session Not Found",
        detail: "This session is no longer available.",
      };
    case "not_session_owner":
      return {
        kind: "error",
        title: "Not Allowed",
        detail: "You can only scan for your own sessions.",
      };
    case "invalid_signature":
    case "not_a_student":
    case "student_not_found":
      return {
        kind: "error",
        title: "Invalid QR Code",
        detail: "This is not a valid student QR code.",
      };
    default:
      return {
        kind: "error",
        title: "Rejected",
        detail: "Could not verify this QR code.",
      };
  }
}

function feedbackColors(kind: FeedbackKind) {
  switch (kind) {
    case "success":
      return { text: "#1B7A2F", border: "#B9E2C0", bg: "#EAF7EC" };
    case "late":
      return { text: "#B26A00", border: "#F3D6A0", bg: "#FFF4E0" };
    case "duplicate":
      return { text: "#8A6D00", border: "#EAD98A", bg: "#FFF7D6" };
    case "offline":
      return { text: "#305CDE", border: "#B9C8F5", bg: "#EAF0FF" };
    case "error":
    default:
      return { text: "#C62828", border: "#F2B9B9", bg: "#FDECEC" };
  }
}

export default function FacultyScanner() {
  const styles = useThemedStyles(baseStyles);
  const themeColors = useThemeColors();
  const router = useRouter();
  const { guard } = useNavigationLock();
  const params = useLocalSearchParams<{
    sessionId?: string;
    session?: string;
  }>();
  const [permission, requestPermission] = useCameraPermissions();
  const requestedPermission = useRef(false);
  const [requesting, setRequesting] = useState(false);

  const [session, setSession] = useState<ScannerSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const processingRef = useRef(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [scannedCount, setScannedCount] = useState(0);
  const [now, setNow] = useState(Date.now());

  const scannedIds = useRef<Set<string>>(new Set());
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load the session: prefer the payload handed over by the generator, then
  // the local SQLite row (offline), then Supabase (web / re-open).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let found: ScannerSession | null = null;

      if (params.session) {
        try {
          found = normalizeSession(JSON.parse(String(params.session)));
        } catch {
          found = null;
        }
      }

      if (!found && params.sessionId) {
        const local = await getLocalSession(String(params.sessionId)).catch(
          () => null,
        );
        found = normalizeSession(local);
      }

      if (!found && params.sessionId) {
        try {
          const { data } = await supabase
            .from("sessions")
            .select("*")
            .eq("id", String(params.sessionId))
            .single();
          found = normalizeSession(data);
        } catch (err) {
          console.log("[Scanner] Remote session load failed:", err);
        }
      }

      if (!cancelled) {
        setSession(found);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [params.session, params.sessionId]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    return () => {
      if (resumeTimer.current) clearTimeout(resumeTimer.current);
    };
  }, []);

  const requestCameraAccess = useCallback(() => {
    setRequesting(true);
    requestPermission()
      .then(() => setRequesting(false))
      .catch(() => setRequesting(false));
  }, [requestPermission]);

  useEffect(() => {
    if (
      permission &&
      !permission.granted &&
      permission.canAskAgain &&
      !requestedPermission.current
    ) {
      requestedPermission.current = true;
      requestCameraAccess();
    }
  }, [permission, requestCameraAccess]);

  const goBack = useCallback(
    () =>
      guard(() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace("/faculty");
        }
      }),
    [guard, router],
  );

  const exit = useExitConfirmation({ onConfirm: goBack });

  const handleScanned = useCallback(
    async ({ data }: { data: string }) => {
      if (processingRef.current || !session) return;
      processingRef.current = true;
      setProcessing(true);

      try {
        const scanTime = Date.now();
        if (new Date(session.expires_at).getTime() <= scanTime) {
          Vibration.vibrate([0, 80]);
          setFeedback({
            kind: "error",
            title: "Session Ended",
            detail: "Attendance can no longer be recorded.",
          });
          return;
        }

        let student: StudentQr | null = null;
        try {
          const parsed = JSON.parse(data);
          if (parsed && typeof parsed === "object" && parsed.studentId) {
            student = parsed as StudentQr;
          }
        } catch {
          student = null;
        }

        if (!student || !student.signature) {
          Vibration.vibrate([0, 80]);
          setFeedback({
            kind: "error",
            title: "Invalid QR Code",
            detail: "This is not a valid student QR code.",
          });
          return;
        }

        const name = student.fullName || "Student";

        if (new Date(String(student.expiresAt)).getTime() < scanTime) {
          Vibration.vibrate([0, 80]);
          setFeedback({
            kind: "error",
            title: "QR Expired",
            detail: `${name} needs to refresh their QR code.`,
          });
          return;
        }

        const mySchool = useAuthStore.getState().schoolId;
        if (student.schoolId && mySchool && student.schoolId !== mySchool) {
          Vibration.vibrate([0, 80]);
          setFeedback({
            kind: "error",
            title: "Wrong School",
            detail: `${name} belongs to a different school.`,
          });
          return;
        }

        // Local duplicate guard (works offline).
        if (scannedIds.current.has(student.studentId)) {
          Vibration.vibrate([0, 60, 60, 60]);
          setFeedback({
            kind: "duplicate",
            title: "Already Recorded",
            detail: `${name} is already marked for this session.`,
          });
          return;
        }
        const existing = await findAttendance(
          session.id,
          student.studentId,
        ).catch(() => null);
        if (existing) {
          scannedIds.current.add(student.studentId);
          Vibration.vibrate([0, 60, 60, 60]);
          setFeedback({
            kind: "duplicate",
            title: "Already Recorded",
            detail: `${name} is already marked for this session.`,
          });
          return;
        }

        // Anti-spam limiter (generous enough for a full class).
        const rateKey = `faculty_scan_${session.faculty_id}`;
        const { allowed, retryAfterMs } = await checkRateLimit(rateKey, {
          maxAttempts: 240,
          windowMs: 60 * 1000,
        });
        if (!allowed) {
          const secs = Math.ceil(retryAfterMs / 1000);
          setFeedback({
            kind: "error",
            title: "Slow Down",
            detail: `Try again in ${secs}s.`,
          });
          return;
        }
        await recordAttempt(rateKey);

        const sessionStart = new Date(session.created_at).getTime();
        const thresholdMs =
          Number(session.late_threshold_minutes ?? 10) * 60 * 1000;
        const isLate =
          Number.isFinite(sessionStart) &&
          scanTime - sessionStart > thresholdMs;
        const attendanceId = `att_${Date.now()}_${Math.random()
          .toString(36)
          .slice(2, 6)}`;
        const scannedAt = new Date().toISOString();

        // Verify + record server-side when online. If the network is
        // unavailable, record optimistically and queue it for later sync.
        let recordedOnServer = false;
        let duplicateOnServer = false;
        let serverStatus: string | null = null;
        let rejectionReason: string | null = null;
        let offline = false;

        try {
          const { data: res, error: fnError } = await supabase.functions.invoke(
            "verify-student",
            {
              body: {
                student,
                sessionId: session.id,
                attendance: {
                  id: attendanceId,
                  session_id: session.id,
                  scanned_at: scannedAt,
                },
              },
            },
          );
          if (fnError) throw fnError;
          const result = typeof res === "string" ? JSON.parse(res) : res;
          if (result?.valid === false) {
            rejectionReason = String(result.reason ?? "invalid");
          } else if (result?.valid === true) {
            recordedOnServer = true;
            duplicateOnServer = !!result.duplicate;
            serverStatus = result.status ?? null;
          }
        } catch (invokeErr) {
          console.log(
            "[Scanner] verify-student unavailable (offline?):",
            invokeErr,
          );
          offline = true;
        }

        if (rejectionReason) {
          Vibration.vibrate([0, 80]);
          setFeedback(feedbackForReason(rejectionReason, name));
          return;
        }

        if (recordedOnServer && duplicateOnServer) {
          scannedIds.current.add(student.studentId);
          Vibration.vibrate([0, 60, 60, 60]);
          setFeedback({
            kind: "duplicate",
            title: "Already Recorded",
            detail: `${name} is already marked for this session.`,
          });
          return;
        }

        const finalStatus = serverStatus ?? (isLate ? "late" : "present");

        await saveAttendance({
          id: attendanceId,
          session_id: session.id,
          student_id: student.studentId,
          scanned_at: scannedAt,
          status: finalStatus,
          token_used: String(student.issuedAt ?? ""),
          payload: data,
        }).catch(() => {});

        if (recordedOnServer) {
          await markSynced("attendance", attendanceId).catch(() => {});
        }

        scannedIds.current.add(student.studentId);
        setScannedCount((c) => c + 1);
        Vibration.vibrate(80);

        logAction("attendance_recorded", {
          tableName: "attendance",
          recordId: attendanceId,
          description: `Recorded ${name} (${finalStatus})`,
        });

        if (offline) {
          setFeedback({
            kind: "offline",
            title: "Saved Offline",
            detail: `${name} — ${finalStatus.toUpperCase()} (syncs when online)`,
          });
        } else {
          setFeedback({
            kind: finalStatus === "late" ? "late" : "success",
            title: finalStatus === "late" ? "Marked Late" : "Marked Present",
            detail: name,
          });
        }
      } catch (err) {
        console.error("Scan handling error:", err);
        setFeedback({
          kind: "error",
          title: "Error",
          detail: "Could not record attendance. Try again.",
        });
      } finally {
        // Auto-resume scanning for the next student.
        if (resumeTimer.current) clearTimeout(resumeTimer.current);
        resumeTimer.current = setTimeout(() => {
          processingRef.current = false;
          setProcessing(false);
        }, 1200);
      }
    },
    [session],
  );

  const remainingMs = session
    ? new Date(session.expires_at).getTime() - now
    : 0;
  const sessionExpired = session ? remainingMs <= 0 : false;
  const remainingLabel = sessionExpired
    ? "Ended"
    : formatTime(Math.ceil(remainingMs / 1000));
  const sessionTitle = session
    ? session.session_type === "event"
      ? session.event_name || session.subject || "Event"
      : session.subject || "Class"
    : "";
  const sessionMeta = session
    ? session.session_type === "event"
      ? session.room || "Event"
      : session.room
        ? `Room: ${session.room}`
        : ""
    : "";
  const feedbackStyle = feedback ? feedbackColors(feedback.kind) : null;

  // Camera permission gate (same pattern as the previous scanner).
  if (!permission?.granted) {
    const awaitingNativePrompt =
      !permission ||
      requesting ||
      (permission.canAskAgain && !requestedPermission.current);

    return (
      <View style={styles.permissionScreen}>
        <Stack.Screen options={{ headerShown: false }} />
        <StatusBar barStyle="light-content" />
        {awaitingNativePrompt ? (
          <Text style={styles.msgText}>Preparing camera…</Text>
        ) : (
          <Modal
            transparent
            visible
            animationType="fade"
            statusBarTranslucent
            onRequestClose={goBack}
          >
            <View style={styles.backdrop}>
              <View style={styles.sheet}>
                <View style={styles.sheetHeader}>
                  <Text style={styles.sheetTitle}>Camera Access Needed</Text>
                  <Text style={styles.sheetMessage}>
                    {permission?.canAskAgain
                      ? "Camera access is required to scan student QR codes."
                      : "Camera access is blocked. Enable it in Settings to scan QR codes."}
                  </Text>
                </View>
                <View style={styles.divider} />
                <TouchableOpacity
                  style={styles.sheetAction}
                  activeOpacity={0.5}
                  onPress={goBack}
                >
                  <Text style={styles.sheetActionText}>Not Now</Text>
                </TouchableOpacity>
                <View style={styles.divider} />
                <TouchableOpacity
                  style={styles.sheetAction}
                  activeOpacity={0.5}
                  onPress={
                    permission?.canAskAgain
                      ? requestCameraAccess
                      : () => Linking.openSettings()
                  }
                >
                  <Text
                    style={[styles.sheetActionText, styles.sheetActionPrimary]}
                  >
                    {permission?.canAskAgain ? "Allow" : "Open Settings"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        )}

        <ExitConfirmationDialog
          visible={exit.visible}
          title="Leave scanner?"
          message="Scanning will stop for this session. You can resume by opening the session again."
          confirmLabel="Leave"
          cancelLabel="Stay"
          onConfirm={exit.confirm}
          onCancel={exit.hide}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="light-content" />

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={themeColors.blueText} />
          <Text style={styles.msgText}>Loading session…</Text>
        </View>
      ) : !session ? (
        <View style={styles.centered}>
          <Text style={styles.msgText}>Session not found.</Text>
          <TouchableOpacity style={styles.doneBtn} onPress={goBack}>
            <Text style={styles.doneText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <LazyCameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            onBarcodeScanned={
              processing || sessionExpired ? undefined : handleScanned
            }
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          />

          <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <SafeAreaView style={styles.overlaySafe} pointerEvents="box-none">
              <View style={styles.topBar}>
                <BackButton
                  onPress={exit.show}
                  style={styles.backBtn}
                  iconStyle={{ tintColor: "#fff" }}
                />
                <View style={styles.titleWrap}>
                  <Text style={styles.title} numberOfLines={1}>
                    {sessionTitle}
                  </Text>
                  <Text style={styles.subtitle} numberOfLines={1}>
                    {sessionExpired
                      ? "Session ended"
                      : `${sessionMeta ? sessionMeta + " · " : ""}Ends in ${remainingLabel}`}
                  </Text>
                </View>
                <View style={styles.countPill}>
                  <Text style={styles.countText}>{scannedCount}</Text>
                </View>
              </View>

              <View style={styles.centerArea}>
                <View style={styles.scanWindow}>
                  <View style={[styles.corner, styles.cornerTL]} />
                  <View style={[styles.corner, styles.cornerTR]} />
                  <View style={[styles.corner, styles.cornerBL]} />
                  <View style={[styles.corner, styles.cornerBR]} />
                  {!processing && !sessionExpired && (
                    <View style={styles.scanLine} />
                  )}
                </View>
                <Text style={styles.scanHint}>
                  {sessionExpired
                    ? "This session has ended."
                    : "Align the student's QR code inside the frame"}
                </Text>
              </View>

              <View style={styles.bottomArea}>
                {feedback && feedbackStyle ? (
                  <View
                    style={[
                      styles.feedbackCard,
                      {
                        borderColor: feedbackStyle.border,
                        backgroundColor: feedbackStyle.bg,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.feedbackTitle,
                        { color: feedbackStyle.text },
                      ]}
                    >
                      {feedback.title}
                    </Text>
                    <Text style={styles.feedbackDetail}>{feedback.detail}</Text>
                  </View>
                ) : (
                  <View style={styles.feedbackIdle}>
                    <Text style={styles.feedbackIdleText}>
                      {sessionExpired
                        ? "Start a new session to keep scanning."
                        : "Scanning resumes automatically after each student."}
                    </Text>
                  </View>
                )}

                <TouchableOpacity style={styles.doneBtn} onPress={exit.show}>
                  <Text style={styles.doneText}>Done</Text>
                </TouchableOpacity>
              </View>
            </SafeAreaView>
          </View>
        </>
      )}

      <ExitConfirmationDialog
        visible={exit.visible}
        title="Leave scanner?"
        message="Scanning will stop for this session. You can resume by opening the session again."
        confirmLabel="Leave"
        cancelLabel="Stay"
        onConfirm={exit.confirm}
        onCancel={exit.hide}
      />
    </View>
  );
}

const CORNER_SIZE = 28;
const CORNER_THICKNESS = 4;
const CORNER_COLOR = "#305CDE";

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
    backgroundColor: "#0D0D0D",
  },
  msgText: { color: "#fff", fontSize: 16 },
  permissionScreen: {
    flex: 1,
    backgroundColor: "#0D0D0D",
    justifyContent: "center",
    alignItems: "center",
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  sheet: {
    width: 270,
    maxWidth: "100%",
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#1C1C1E",
  },
  sheetHeader: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 18,
    gap: 6,
  },
  sheetTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
    textAlign: "center",
  },
  sheetMessage: {
    color: "rgba(255,255,255,0.6)",
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#3A3A3C",
  },
  sheetAction: {
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetActionText: {
    color: "#0A84FF",
    fontSize: 17,
    fontWeight: "400",
  },
  sheetActionPrimary: { fontWeight: "600" },
  overlaySafe: { flex: 1, justifyContent: "space-between" },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 8,
    marginTop: 42,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  titleWrap: { flex: 1 },
  title: { color: "#fff", fontSize: 18, fontWeight: "800" },
  subtitle: { color: "rgba(255,255,255,0.6)", fontSize: 12, marginTop: 2 },
  countPill: {
    minWidth: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#305CDE",
    borderWidth: 1,
    borderColor: "#305CDE",
    alignItems: "center",
  },
  countText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  centerArea: { alignItems: "center", gap: 16 },
  scanWindow: { width: SCAN_SIZE, height: SCAN_SIZE },
  corner: { position: "absolute", width: CORNER_SIZE, height: CORNER_SIZE },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderColor: CORNER_COLOR,
    borderTopLeftRadius: 6,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderColor: CORNER_COLOR,
    borderTopRightRadius: 6,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderColor: CORNER_COLOR,
    borderBottomLeftRadius: 6,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderColor: CORNER_COLOR,
    borderBottomRightRadius: 6,
  },
  scanLine: {
    position: "absolute",
    top: "50%",
    left: 8,
    right: 8,
    height: 2,
    backgroundColor: CORNER_COLOR,
    opacity: 0.8,
    borderRadius: 1,
  },
  scanHint: { color: "rgba(255,255,255,0.75)", fontSize: 13 },
  bottomArea: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    gap: 12,
  },
  feedbackCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: 16,
    gap: 4,
  },
  feedbackTitle: { fontSize: 16, fontWeight: "800" },
  feedbackDetail: { color: "#333", fontSize: 13, lineHeight: 18 },
  feedbackIdle: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  feedbackIdleText: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 13,
    textAlign: "center",
  },
  doneBtn: {
    backgroundColor: "#305CDE",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  doneText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
});
