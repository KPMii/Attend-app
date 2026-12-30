import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  hasLinkedGoogle,
  linkGoogleAccount,
  unlinkGoogleAccount,
} from "../lib/googleAuth";
import { useThemedStyles } from "../lib/theme";

const BLUE = "#305CDE";
const FADED_BLUE = "#F0F3FF";
const WHITE = "#FFFFFF";
const INK = "#171C2E";
const MUTED = "#55596B";
const RED_FILL = "#FFD8D4";
const RED = "#D90000";

type Message = { ok: boolean; text: string } | null;

export default function LinkGoogleAccount() {
  const styles = useThemedStyles(baseStyles);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [linked, setLinked] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [message, setMessage] = useState<Message>(null);

  const refresh = async () => {
    try {
      const status = await hasLinkedGoogle();
      setLinked(status.linked);
      setEmail(status.email);
    } catch (err: any) {
      setMessage({
        ok: false,
        text: err?.message ?? "Could not check connected accounts.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const handleLink = async () => {
    setBusy(true);
    setMessage(null);

    const result = await linkGoogleAccount();
    if (!result.success) {
      if (!result.cancelled) setMessage({ ok: false, text: result.message });
      setBusy(false);
      return;
    }

    await refresh();
    setMessage({ ok: true, text: "Google account linked." });
    setBusy(false);
  };

  const handleUnlink = async () => {
    setBusy(true);
    setMessage(null);

    const result = await unlinkGoogleAccount();
    if (!result.success) {
      setMessage({ ok: false, text: result.message });
      setBusy(false);
      return;
    }

    await refresh();
    setMessage({ ok: true, text: "Google account unlinked." });
    setBusy(false);
  };

  if (loading) {
    return (
      <View style={styles.statusRow}>
        <ActivityIndicator size="small" color={BLUE} />
        <Text style={styles.statusMeta}>Checking connected accounts...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.statusRow}>
        <Image
          style={styles.icon}
          source={require("../app/assets/icons/google-icon.png")}
        />
        <View style={styles.statusInfo}>
          {linked && email ? (
            <Text style={styles.signedIn}>{email}</Text>
          ) : (
            <Text style={styles.statusMeta}>
              Link Google to sign in without typing your student number.
            </Text>
          )}
        </View>

        <TouchableOpacity
          style={[
            styles.button,
            linked ? styles.buttonDanger : styles.buttonPrimary,
            busy && styles.buttonDisabled,
          ]}
          onPress={linked ? handleUnlink : handleLink}
          disabled={busy}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.buttonText,
              linked ? styles.buttonTextDanger : styles.buttonTextPrimary,
            ]}
          >
            {busy
              ? linked
                ? "Disconnecting..."
                : "Connecting..."
              : linked
                ? "Disconnect"
                : "Connect"}
          </Text>
        </TouchableOpacity>
      </View>

      {message && (
        <Text
          style={[styles.message, message.ok ? styles.success : styles.error]}
        >
          {message.text}
        </Text>
      )}
    </View>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    gap: 12,
  },

  icon: {
    width: 30,
    height: 30,
  },

  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: -15,
  },

  statusInfo: {
    flex: 1,
    gap: 2,
  },

  statusTitle: {
    color: INK,
    fontSize: 14,
    fontWeight: "700",
    fontFamily: "Inter_400Regular",
  },

  statusMeta: {
    color: MUTED,
    fontSize: 12,
    lineHeight: 17,
    fontFamily: "Inter_400Regular",
  },

  signedIn: {
    color: MUTED,
    fontSize: 12.2,
    lineHeight: 17,
    fontFamily: "Inter_400Regular",
    width: 175,
    marginBottom: 5,
  },

  message: {
    fontSize: 13,
    lineHeight: 18,
    marginLeft: 2,
  },

  success: {
    color: "#287A3E",
  },

  error: {
    color: "#D90000",
  },

  button: {
    height: 30,
    width: 120,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },

  buttonPrimary: {
    backgroundColor: BLUE,
    shadowColor: BLUE,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 7,
    elevation: 4,
  },

  buttonDanger: {
    backgroundColor: RED,
  },

  buttonDisabled: {
    opacity: 0.4,
  },

  buttonText: {
    fontSize: 15,
    fontWeight: "700",
    fontFamily: "Inter_400Regular",
  },

  buttonTextPrimary: {
    color: WHITE,
  },

  buttonTextDanger: {
    color: WHITE,
  },
});
