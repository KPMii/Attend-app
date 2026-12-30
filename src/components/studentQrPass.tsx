import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { captureRef } from "react-native-view-shot";
import { supabase } from "../lib/supabase";
import { colors, font, useThemeColors, useThemedStyles } from "../lib/theme";
import { LazyQRCode } from "./lazyQRCode";

export type StudentPassPayload = {
  kind: "pass";
  passId: string;
  studentId: string;
  fullName: string | null;
  schoolIdNo: string | null;
  schoolId: string | null;
  role: string;
  issuedAt: string;
  expiresAt: string | null;
  signature: string;
};

type FunctionError = {
  name?: string;
  message?: string;
  context?: { json?: () => Promise<any> };
};

// supabase-js exposes the raw Response on HTTP errors; read its JSON body so we
// can surface the edge function's real message (e.g. "Forbidden" or
// "Pass signing secret is not configured").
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

/**
 * Fetch (and, on first call, create) the student's long-lived printable pass.
 * Pass `studentId` when an admin/faculty member downloads a student's pass;
 * omit it to fetch the signed-in student's own pass.
 */
export async function fetchStudentPass(
  studentId?: string,
): Promise<StudentPassPayload> {
  const { data, error } = await supabase.functions.invoke(
    "issue-student-pass",
    { body: studentId ? { studentId } : {} },
  );
  if (error) throw error;
  const result = typeof data === "string" ? JSON.parse(data) : data;
  if (!result?.signature || !result?.studentId) {
    throw new Error(result?.error ?? "No QR pass returned");
  }
  return result as StudentPassPayload;
}

export function StudentQrPassCard({
  payload,
}: {
  payload: StudentPassPayload;
}) {
  const styles = useThemedStyles(baseStyles);
  // RN 0.88 types `View` refs as host elements, which don't line up with
  // view-shot's CaptureTarget union — `any` keeps both happy.
  const shotRef = useRef<any>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const expiresLabel = payload.expiresAt
    ? `Valid until ${new Date(payload.expiresAt).toLocaleDateString()}`
    : "No expiry — revocable by admin";

  const handleSave = async () => {
    setSaveError(null);
    setSaving(true);
    try {
      const tmpUri = await captureRef(shotRef, {
        format: "png",
        quality: 1,
        result: "tmpfile",
      });
      const safeId = (payload.schoolIdNo || payload.studentId).replace(
        /[^a-zA-Z0-9_-]/g,
        "_",
      );
      let fileUri = tmpUri;
      if (FileSystem.cacheDirectory) {
        fileUri = `${FileSystem.cacheDirectory}student-pass-${safeId}.png`;
        await FileSystem.copyAsync({ from: tmpUri, to: fileUri });
      }
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: "image/png",
          dialogTitle: "Save QR Pass",
        });
      } else {
        setSaveError("Sharing is not available on this device.");
      }
    } catch (e) {
      setSaveError(
        e instanceof Error ? e.message : "Could not create the QR image.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.cardWrap}>
      <View ref={shotRef} collapsable={false} style={styles.passCard}>
        <Text style={styles.passBrand}>DUMALO</Text>
        <Text style={styles.passTitle}>Student Attendance Pass</Text>
        <View style={styles.qrWrap}>
          <LazyQRCode
            value={JSON.stringify(payload)}
            size={220}
            color="#0D0D0D"
            backgroundColor="#FFFFFF"
          />
        </View>
        <Text style={styles.passName}>{payload.fullName || "Student"}</Text>
        <Text style={styles.passMeta}>
          Student ID: {payload.schoolIdNo || "—"}
        </Text>
        <Text style={styles.passMeta}>{expiresLabel}</Text>
      </View>

      <TouchableOpacity
        style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
        onPress={handleSave}
        disabled={saving}
      >
        <Text style={styles.saveBtnText}>
          {saving ? "Preparing..." : "Save QR Image"}
        </Text>
      </TouchableOpacity>
      {saveError ? <Text style={styles.errorText}>{saveError}</Text> : null}
    </View>
  );
}

export function StudentQrPassModal({
  visible,
  studentId,
  title = "QR Pass",
  onClose,
}: {
  visible: boolean;
  studentId?: string;
  title?: string;
  onClose: () => void;
}) {
  const styles = useThemedStyles(baseStyles);
  const themeColors = useThemeColors();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<StudentPassPayload | null>(null);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      setPayload(null);
      try {
        await supabase.auth.getSession();
        const pass = await fetchStudentPass(studentId);
        if (!cancelled) setPayload(pass);
      } catch (err) {
        if (!cancelled) {
          setError(
            (await readFunctionError(err)) ?? "Could not load the QR pass.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [visible, studentId]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.sheetBody}>
            {loading ? (
              <ActivityIndicator size="large" color={themeColors.blueText} />
            ) : null}
            {!loading && error ? (
              <Text style={styles.errorText}>{error}</Text>
            ) : null}
            {!loading && payload ? (
              <StudentQrPassCard payload={payload} />
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const baseStyles = StyleSheet.create({
  cardWrap: { alignItems: "center", gap: 14 },
  passCard: {
    width: 300,
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 22,
    paddingHorizontal: 20,
    gap: 6,
  },
  passBrand: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 2,
    color: colors.blue,
    fontFamily: font,
  },
  passTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.ink,
    fontFamily: font,
    marginBottom: 6,
  },
  qrWrap: {
    backgroundColor: "#FFFFFF",
    padding: 10,
    borderRadius: 12,
    marginBottom: 6,
  },
  passName: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.ink,
    fontFamily: font,
    textAlign: "center",
  },
  passMeta: {
    fontSize: 12,
    color: colors.muted,
    fontFamily: font,
  },
  saveBtn: {
    height: 48,
    width: "100%",
    maxWidth: 300,
    borderRadius: 13,
    backgroundColor: colors.blue,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnDisabled: { opacity: 0.5 },
  saveBtnText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: "700",
    fontFamily: font,
  },
  errorText: {
    color: colors.red,
    fontSize: 13,
    textAlign: "center",
    fontFamily: font,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "88%",
    paddingTop: 16,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.ink,
    fontFamily: font,
  },
  closeBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: colors.fadedBlue,
  },
  closeBtnText: {
    color: colors.blue,
    fontSize: 13,
    fontWeight: "700",
    fontFamily: font,
  },
  sheetBody: {
    paddingHorizontal: 20,
    paddingBottom: 32,
    alignItems: "center",
    gap: 14,
  },
});
