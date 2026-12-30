import AsyncStorage from "@react-native-async-storage/async-storage";
import { Stack, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuthStore } from "../../../stores/authStore";
import { LazyQRCode } from "../../components/lazyQRCode";
import { ExitConfirmationDialog } from "../../components/exitConfirmationDialog";
import { useExitConfirmation } from "../../lib/useExitConfirmation";
import { useNavigationLock } from "../../lib/useNavigationLock";
import { supabase } from "../../lib/supabase";
import { StudentQrPassModal } from "../../components/studentQrPass";

import BackButton from "@/components/backButton";
import { useThemeColors, useThemedStyles } from "../../lib/theme";

const { width } = Dimensions.get("window");
const CACHE_PREFIX = "dumalo.student.qr.";
// Re-sign well before the server-side 5-minute token expires. Every rotation
// costs a sign-student edge invocation, so refreshing every 2 minutes keeps the
// QR fresh while halving the load (~30 invocations/student/hour, not ~60).
const REFRESH_INTERVAL_MS = 120 * 1000;

type FunctionError = {
  name?: string;
  message?: string;
  context?: { json?: () => Promise<any> };
};

// supabase-js exposes the raw Response on HTTP errors; read its JSON body so we
// can surface the edge function's real message (e.g. "Forbidden — student only"
// or "Signing secret is not configured") instead of a generic offline error.
async function readFunctionError(err: unknown): Promise<string | null> {
  const e = err as FunctionError | null;
  try {
    const body = await e?.context?.json?.();
    if (body?.error) return String(body.error);
  } catch {
    // Response body wasn't JSON — fall through to the generic message.
  }
  return e?.message ? String(e.message) : null;
}

function isNetworkFailure(err: unknown): boolean {
  const name = (err as FunctionError | null)?.name ?? "";
  return name === "FunctionsFetchError" || name === "TypeError";
}

type StudentQrPayload = {
  kind?: string;
  passId?: string | null;
  studentId: string;
  fullName: string | null;
  schoolIdNo: string | null;
  schoolId: string | null;
  role: string;
  issuedAt: string;
  expiresAt: string;
  signature: string;
};

export default function StudentQrCode() {
  const styles = useThemedStyles(baseStyles);
  const themeColors = useThemeColors();
  const router = useRouter();
  const { guard } = useNavigationLock();
  const userId = useAuthStore((s) => s.userId);
  const cachedName = useAuthStore((s) => s.fullName);
  const cachedStudentNumber = useAuthStore((s) => s.studentNumber);

  const [payload, setPayload] = useState<StudentQrPayload | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassModal, setShowPassModal] = useState(false);

  const mounted = useRef(true);
  const payloadRef = useRef<StudentQrPayload | null>(null);

  useEffect(() => {
    payloadRef.current = payload;
  }, [payload]);

  const cacheKey = userId ? `${CACHE_PREFIX}${userId}` : null;

  const refresh = useCallback(async () => {
    if (!cacheKey) return;
    try {
      // Make sure the access token is fresh before signing — functions.invoke
      // does not refresh an expired session on its own.
      await supabase.auth.getSession();

      const { data, error: fnError } = await supabase.functions.invoke(
        "sign-student",
        { body: {} },
      );
      if (fnError) throw fnError;
      const result = typeof data === "string" ? JSON.parse(data) : data;
      if (!result?.signature || !result?.studentId) {
        throw new Error("No signed QR returned");
      }
      const next = result as StudentQrPayload;
      if (!mounted.current) return;
      setPayload(next);
      setStatus("ready");
      setOffline(false);
      setError(null);
      AsyncStorage.setItem(cacheKey, JSON.stringify(next)).catch(() => {});
    } catch (err) {
      console.log("[StudentQR] Sign failed (offline?):", err);
      if (!mounted.current) return;

      // Offline fallback: keep showing the last signed QR only while it is
      // still within its validity window.
      const current = payloadRef.current;
      if (current && new Date(current.expiresAt).getTime() > Date.now()) {
        setOffline(true);
        setStatus("ready");
        return;
      }

      const cachedRaw = await AsyncStorage.getItem(cacheKey).catch(() => null);
      if (cachedRaw) {
        try {
          const cached = JSON.parse(cachedRaw) as StudentQrPayload;
          if (
            cached?.signature &&
            new Date(cached.expiresAt).getTime() > Date.now()
          ) {
            if (!mounted.current) return;
            setPayload(cached);
            setOffline(true);
            setStatus("ready");
            return;
          }
        } catch {
          // ignore corrupt cache
        }
      }

      if (!mounted.current) return;
      setStatus("error");
      const serverMessage = await readFunctionError(err);
      setError(
        isNetworkFailure(err) || !serverMessage
          ? "Connect to the internet to load a fresh QR code."
          : `Could not load your QR code: ${serverMessage}`,
      );
    }
  }, [cacheKey]);

  useEffect(() => {
    mounted.current = true;
    refresh();
    const timer = setInterval(refresh, REFRESH_INTERVAL_MS);
    return () => {
      mounted.current = false;
      clearInterval(timer);
    };
  }, [refresh]);

  const handleBack = () =>
    guard(() => {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/student");
      }
    });

  const exit = useExitConfirmation({ onConfirm: handleBack });

  const displayName = payload?.fullName || cachedName || "Student";
  const displayIdNo = payload?.schoolIdNo || cachedStudentNumber || "—";

  return (
    <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <BackButton
          onPress={exit.show}
          style={styles.backBtn}
          iconStyle={{ tintColor: WHITE }}
        />
        <Text style={styles.headerTitle}>My QR Code</Text>
      </View>

      <View style={styles.body}>
        <View style={styles.card}>
          {status === "loading" && (
            <View style={styles.qrPlaceholder}>
              <ActivityIndicator size="large" color={themeColors.blueText} />
            </View>
          )}

          {status === "ready" && payload && (
            <View style={styles.qrInner}>
              <LazyQRCode
                value={JSON.stringify(payload)}
                size={width * 0.6}
                color="#0D0D0D"
                backgroundColor="#FFFFFF"
              />
            </View>
          )}

          {status === "error" && (
            <View style={styles.qrPlaceholder}>
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity style={styles.retryBtn} onPress={refresh}>
                <Text style={styles.retryText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          )}

          <Text style={styles.name}>{displayName}</Text>
          <Text style={styles.idNo}>Student ID: {displayIdNo}</Text>
        </View>

        <Text style={styles.hint}>
          Show this QR code to your instructor so they can scan it to record
          your attendance.
        </Text>

        <TouchableOpacity
          style={styles.passBtn}
          onPress={() => setShowPassModal(true)}
        >
          <Text style={styles.passBtnText}>Save QR Pass</Text>
        </TouchableOpacity>
      </View>

      <StudentQrPassModal
        visible={showPassModal}
        title="My QR Pass"
        onClose={() => setShowPassModal(false)}
      />

      <ExitConfirmationDialog
        visible={exit.visible}
        title="Close QR code?"
        message="You'll return to the student home screen."
        confirmLabel="Close"
        cancelLabel="Stay"
        onConfirm={exit.confirm}
        onCancel={exit.hide}
      />
    </SafeAreaView>
  );
}

const BLUE = "#305CDE";
const WHITE = "#FFFFFF";
const LIGHT_GRAY = "#F4F5FA";
const DARK_GRAY = "#1a1a1a";
const MEDIUM_GRAY = "#9a9a9a";

const baseStyles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: BLUE },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
    gap: 8,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { color: WHITE, fontSize: 22, fontWeight: "800" },
  body: {
    flex: 1,
    backgroundColor: LIGHT_GRAY,
    paddingHorizontal: 24,
    paddingTop: 28,
    alignItems: "center",
  },
  card: {
    width: "100%",
    backgroundColor: WHITE,
    borderRadius: 24,
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: 6,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  qrPlaceholder: {
    width: width * 0.6,
    height: width * 0.6,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  qrInner: { borderRadius: 8, overflow: "hidden" },
  errorText: {
    color: DARK_GRAY,
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
  },
  retryBtn: {
    backgroundColor: BLUE,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 24,
  },
  retryText: { color: WHITE, fontSize: 14, fontWeight: "700" },
  name: {
    color: DARK_GRAY,
    fontSize: 19,
    fontWeight: "800",
    marginTop: 18,
    textAlign: "center",
  },
  idNo: { color: MEDIUM_GRAY, fontSize: 14 },
  statusPill: {
    marginTop: 14,
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderWidth: 1,
  },
  statusPillOnline: {
    backgroundColor: "#EAF7EC",
    borderColor: "#B9E2C0",
  },
  statusPillOffline: {
    backgroundColor: "#FFF4E0",
    borderColor: "#F3D6A0",
  },
  statusText: { fontSize: 12, fontWeight: "700" },
  hint: {
    color: MEDIUM_GRAY,
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 20,
  },
  passBtn: {
    marginTop: 16,
    backgroundColor: BLUE,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 28,
  },
  passBtnText: { color: WHITE, fontSize: 14, fontWeight: "700" },
});
