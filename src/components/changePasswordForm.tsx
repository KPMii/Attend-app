import { useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../lib/supabase";
import {
  colors,
  font,
  useThemeColors,
  useThemedStyles,
  useUi,
} from "../lib/theme";

export default function ChangePasswordForm() {
  const styles = useThemedStyles(baseStyles);
  const themeColors = useThemeColors();
  const ui = useUi();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);

  const [message, setMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const canSubmit =
    current.length > 0 && next.length >= 6 && next === confirm && !busy;

  const handleChange = async () => {
    if (!canSubmit) return;

    setBusy(true);
    setMessage(null);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user?.email) {
        throw new Error("Could not identify your account.");
      }

      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: current,
      });

      if (verifyError) {
        throw new Error("Current password is incorrect.");
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: next,
      });

      if (updateError) throw updateError;

      setCurrent("");
      setNext("");
      setConfirm("");

      setMessage({
        ok: true,
        text: "Password updated successfully.",
      });
    } catch (err: any) {
      setMessage({
        ok: false,
        text: err?.message ?? "Something went wrong.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={ui.label}>CURRENT PASSWORD</Text>

      <View style={ui.field}>
        <TextInput
          style={ui.fieldText}
          value={current}
          onChangeText={setCurrent}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Enter current password"
          placeholderTextColor={themeColors.mutedLight}
        />
      </View>

      <Text style={ui.label}>NEW PASSWORD</Text>

      <View style={ui.field}>
        <TextInput
          style={ui.fieldText}
          value={next}
          onChangeText={setNext}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Minimum 6 characters"
          placeholderTextColor={themeColors.mutedLight}
        />
      </View>

      <Text style={ui.label}>CONFIRM NEW PASSWORD</Text>

      <View style={ui.field}>
        <TextInput
          style={ui.fieldText}
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Confirm new password"
          placeholderTextColor={themeColors.mutedLight}
        />
      </View>

      <TouchableOpacity
        style={styles.showPasswordRow}
        onPress={() => setShowPassword((prev) => !prev)}
        activeOpacity={0.7}
      >
        <View style={[styles.checkbox, showPassword && styles.checkboxChecked]}>
          {showPassword && <Text style={styles.checkboxMark}>✓</Text>}
        </View>
        <Text style={styles.showPasswordText}>Show password</Text>
      </TouchableOpacity>

      {message && (
        <Text
          style={[styles.message, message.ok ? styles.success : styles.error]}
        >
          {message.text}
        </Text>
      )}

      <TouchableOpacity
        style={[
          ui.pillButton,
          styles.updateButton,
          !canSubmit && ui.pillButtonDisabled,
        ]}
        onPress={handleChange}
        disabled={!canSubmit}
        activeOpacity={0.8}
      >
        <Text style={ui.pillButtonText}>
          {busy ? "Updating..." : "Update Password"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    gap: 10,
  },

  showPasswordRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 2,
    marginLeft: 2,
  },

  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.mutedLight,
    alignItems: "center",
    justifyContent: "center",
  },

  checkboxChecked: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },

  checkboxMark: {
    color: colors.white,
    fontSize: 13,
    fontWeight: "700",
  },

  showPasswordText: {
    color: colors.muted,
    fontSize: 13,
    fontFamily: font,
  },

  message: {
    marginLeft: 2,
    fontSize: 13,
    lineHeight: 18,
  },

  success: {
    color: colors.success,
    fontFamily: font,
  },

  error: {
    color: colors.red,
    fontFamily: font,
  },

  updateButton: {
    alignSelf: "flex-end",
    height: 44,
    paddingHorizontal: 24,
  },
});
