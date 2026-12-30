import { useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthStore } from "../../stores/authStore";
import { supabase } from "../lib/supabase";
import {
  colors,
  font,
  useThemeColors,
  useThemedStyles,
  useUi,
} from "../lib/theme";

export default function EditDisplayName() {
  const styles = useThemedStyles(baseStyles);
  const themeColors = useThemeColors();
  const ui = useUi();
  const userId = useAuthStore((s) => s.userId);
  const fullName = useAuthStore((s) => s.fullName);

  const [name, setName] = useState(fullName ?? "");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!userId || !name.trim()) return;

    setBusy(true);
    setSaved(false);
    setError(null);

    const { error: saveError } = await supabase
      .from("profiles")
      .update({
        full_name: name.trim(),
      })
      .eq("id", userId);

    if (saveError) {
      setError(saveError.message);
    } else {
      setSaved(true);

      useAuthStore.getState().hydrate();
    }

    setBusy(false);
  };

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <View style={[ui.field, styles.field]}>
          <TextInput
            style={ui.fieldText}
            value={name}
            onChangeText={(value) => {
              setName(value);
              setSaved(false);
              setError(null);
            }}
            placeholder="Your full name"
            placeholderTextColor={themeColors.mutedLight}
            autoCapitalize="words"
            autoCorrect={false}
          />
        </View>

        <TouchableOpacity
          style={[
            ui.pillButton,
            styles.saveButton,
            (!name.trim() || busy) && ui.pillButtonDisabled,
          ]}
          onPress={handleSave}
          disabled={!name.trim() || busy}
          activeOpacity={0.8}
        >
          <Text style={ui.pillButtonText}>{busy ? "Saving..." : "Save"}</Text>
        </TouchableOpacity>
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      {saved && <Text style={styles.saved}>Name updated</Text>}
    </View>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    gap: 8,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  field: {
    flex: 1,
  },

  saveButton: {
    height: 52,
    paddingHorizontal: 20,
  },

  error: {
    marginLeft: 2,
    fontSize: 13,
    lineHeight: 18,
    color: colors.red,
    fontFamily: font,
  },

  saved: {
    marginLeft: 2,
    fontSize: 13,
    lineHeight: 18,
    color: colors.success,
    fontFamily: font,
  },
});
