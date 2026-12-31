import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { colors, font, useThemedStyles } from "../lib/theme";

type ThemeToggleProps = {
  isDark: boolean;
  onChange: (isDark: boolean) => void;
};

export default function ThemeToggle({ isDark, onChange }: ThemeToggleProps) {
  const styles = useThemedStyles(baseStyles);

  return (
    <View style={styles.track} accessibilityRole="radiogroup">
      <TouchableOpacity
        style={[styles.segment, !isDark && styles.segmentSelected]}
        onPress={() => onChange(false)}
        activeOpacity={0.75}
        accessibilityRole="radio"
        accessibilityLabel="Light appearance"
        accessibilityState={{ selected: !isDark }}
      >
        <Text style={[styles.label, !isDark && styles.labelSelected]}>
          Light
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.segment, isDark && styles.segmentSelected]}
        onPress={() => onChange(true)}
        activeOpacity={0.75}
        accessibilityRole="radio"
        accessibilityLabel="Dark appearance"
        accessibilityState={{ selected: isDark }}
      >
        <Text style={[styles.label, isDark && styles.labelSelected]}>Dark</Text>
      </TouchableOpacity>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  track: {
    flexDirection: "row",
    alignItems: "center",
    padding: 2,
    borderRadius: 14,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },

  segment: {
    minWidth: 72,
    height: 40,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },

  segmentSelected: {
    backgroundColor: colors.fadedBlue,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 1,
  },

  label: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: "600",
    fontFamily: font,
  },

  labelSelected: {
    color: colors.blue,
    fontWeight: "700",
  },
});
