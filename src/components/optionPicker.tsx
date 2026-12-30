import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { colors, font, useThemedStyles } from "../lib/theme";

export type OptionItem = {
  id: string;
  label: string;
  meta?: string;
};

export type OptionPickerProps = {
  items: OptionItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
};

export default function OptionPicker({
  items,
  selectedId,
  onSelect,
}: OptionPickerProps) {
  const styles = useThemedStyles(baseStyles);
  return (
    <View style={styles.list}>
      {items.map((item) => {
        const selected = selectedId === item.id;

        return (
          <TouchableOpacity
            key={item.id}
            style={[styles.option, selected && styles.optionSelected]}
            onPress={() => onSelect(item.id)}
            activeOpacity={0.75}
          >
            <View style={styles.content}>
              <Text
                style={[styles.label, selected && styles.labelSelected]}
                numberOfLines={1}
              >
                {item.label}
              </Text>
              {item.meta ? <Text style={styles.meta}>{item.meta}</Text> : null}
            </View>

            {selected && (
              <View style={styles.mark}>
                <Text style={styles.markText}>✓</Text>
              </View>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const baseStyles = StyleSheet.create({
  list: {
    gap: 8,
  },

  option: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },

  optionSelected: {
    borderColor: colors.blue,
    backgroundColor: colors.fadedBlue,
  },

  content: {
    flex: 1,
    gap: 3,
  },

  label: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "600",
    fontFamily: font,
  },

  labelSelected: {
    color: colors.blue,
    fontWeight: "700",
  },

  meta: {
    color: colors.mutedLight,
    fontSize: 11,
    fontFamily: font,
  },

  mark: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: colors.blue,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 10,
  },

  markText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: "800",
  },
});
