import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useThemedStyles } from "../lib/theme";

export type ExitConfirmationDialogProps = {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ExitConfirmationDialog({
  visible,
  title,
  message,
  confirmLabel = "Exit",
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
  onCancel,
}: ExitConfirmationDialogProps) {
  const styles = useThemedStyles(baseStyles);
  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable style={styles.card} onPress={() => {}}>
          <Text style={styles.title}>{title}</Text>
          {message ? <Text style={styles.message}>{message}</Text> : null}
          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.button, styles.cancel]}
              onPress={onCancel}
              activeOpacity={0.3}
            >
              <Text style={styles.cancelText}>{cancelLabel}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.button,
                destructive ? styles.destructive : styles.confirm,
              ]}
              onPress={onConfirm}
              activeOpacity={0.3}
            >
              <Text style={styles.confirmText}>{confirmLabel}</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const baseStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  card: {
    width: 300,
    maxWidth: "100%",
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 18,
    gap: 10,
  },
  title: {
    color: "#171C2E",
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
  },
  message: {
    color: "#626575",
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 12,
  },
  button: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  cancel: {
    backgroundColor: "#F1F5F9",
  },
  confirm: {
    backgroundColor: "#305CDE",
  },
  destructive: {
    backgroundColor: "#E00000",
  },
  cancelText: {
    color: "#434654",
    fontSize: 15,
    fontWeight: "700",
  },
  confirmText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
});
