import {
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthStore } from "../../../../stores/authStore";
import { ExitConfirmationDialog } from "../../../components/exitConfirmationDialog";
import { logoutAndRedirect } from "../../../lib/navigation";
import { useExitConfirmation } from "../../../lib/useExitConfirmation";
import { useNavigationLock } from "../../../lib/useNavigationLock";
import { useThemedStyles } from "../../../lib/theme";
import ThemedIcon from "../../../components/themedIcon";

export default function StudentCouncilHome() {
  const styles = useThemedStyles(baseStyles);
  const { push, isLocked } = useNavigationLock();

  const fullName = useAuthStore((s) => s.fullName);
  const studentNumber = useAuthStore((s) => s.studentNumber);
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const role = useAuthStore((s) => s.role);

  const isStudentCouncil = role === "student_council_officer";

  const exit = useExitConfirmation({ onConfirm: logoutAndRedirect });

  const handleLogout = () => {
    exit.show();
  };

  function getGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return "Good Morning";
    if (hour < 18) return "Good Afternoon";
    else return "Good Evening";
  }

  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.root}>
        <StatusBar barStyle="light-content" />

        <View style={styles.header}>
          <Text style={styles.headerTitle}>
            {isStudentCouncil ? "Student Council" : "Faculty Home"}
          </Text>

          <View style={styles.greetingCard}>
            <Text style={styles.greetingText}>{getGreeting()}</Text>
            <Text style={styles.greetingName}>{fullName ?? "-"}</Text>
            <Text style={styles.greetingMeta}>Student ID:</Text>
            <Text style={styles.greetingMeta}>
              {studentNumber ?? "Student"}
            </Text>
            <Text style={styles.greetingDate}>{today}</Text>
          </View>
        </View>

        <View style={styles.body}>
          <Text style={styles.sectionLabel}>Attendance</Text>
          <TouchableOpacity
            style={styles.startCard}
            onPress={() => push("/student/qrcode")}
            disabled={isLocked}
          >
            <Text style={styles.startTitle}>Show My QR Code</Text>
            <Text style={styles.startSub}>
              Let your instructor scan your personal QR to record your
              attendance.
            </Text>
          </TouchableOpacity>

          <Text style={styles.sectionLabel}>Student Council Management</Text>
          <View style={styles.pillRow}>
            <TouchableOpacity
              style={styles.pill}
              onPress={() => push("/faculty/sessions")}
              disabled={isLocked}
            >
              <ThemedIcon
                source={require("../../assets/icons/SessionHistory.png")}
                style={styles.pillEmoji}
              />
              <Text style={styles.pillLabel}>Session{"\n"}History</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.pill}
              onPress={() => push("/faculty/qrgenerator")}
              disabled={isLocked}
            >
              <ThemedIcon
                source={require("../../assets/icons/Users.png")}
                style={styles.pillEmoji}
              />
              <Text style={styles.pillLabel}>Start Event Session</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.pill}
              onPress={() => push("/faculty/reports")}
              disabled={isLocked}
            >
              <ThemedIcon
                source={require("../../assets/icons/Document.png")}
                style={styles.pillEmoji}
              />
              <Text style={styles.pillLabel}>Reports & {"\n"} Exports</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionLabel}>Account</Text>
          <View style={styles.listGroup}>
            <TouchableOpacity
              style={styles.listRow}
              onPress={() => push("/faculty/student-council/settings")}
              disabled={isLocked}
            >
              <ThemedIcon
                source={require("../../assets/icons/Settings.png")}
                style={styles.listIcon}
              />
              <Text style={styles.listLabel}>Settings</Text>
              <Text style={styles.listChevron}>›</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.divider} />
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Text style={styles.logoutText}>Log Out</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.bottomBox}>
          <Text></Text>
        </View>
      </View>

      <ExitConfirmationDialog
        visible={exit.visible}
        title="Log out?"
        message="You'll be signed out."
        confirmLabel="Log Out"
        cancelLabel="Cancel"
        destructive
        onConfirm={exit.confirm}
        onCancel={exit.hide}
      />
    </SafeAreaView>
  );
}

const BLUE = "#4361EE";
const WHITE = "#FFFFFF";
const LIGHT_GRAY = "#F4F5FA";
const DARK_GRAY = "#1a1a1a";
const MEDIUM_GRAY = "#9a9a9a";
const RED = "#F2534D";

const baseStyles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: BLUE,
  },
  root: {
    flex: 1,
    backgroundColor: LIGHT_GRAY,
  },
  header: {
    backgroundColor: BLUE,
    paddingHorizontal: 24,
  },
  bottomBox: {
    backgroundColor: BLUE,
    paddingHorizontal: 24,
    paddingBottom: 48,
  },
  headerTitle: {
    color: WHITE,
    fontSize: 26,
    fontWeight: "800",
    textAlign: "center",
    marginTop: 72,
    marginBottom: 20,
  },
  greetingCard: {
    backgroundColor: WHITE,
    borderRadius: 20,
    padding: 20,
    marginBottom: -44,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  greetingText: {
    color: DARK_GRAY,
    fontSize: 15,
  },
  greetingName: {
    color: DARK_GRAY,
    fontSize: 18,
    fontWeight: "800",
    marginTop: 2,
  },
  greetingMeta: {
    color: DARK_GRAY,
    fontSize: 14,
  },
  greetingDate: {
    color: MEDIUM_GRAY,
    fontSize: 13,
    marginTop: 8,
  },
  body: {
    flex: 1,
    paddingTop: 60,
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  sectionLabel: {
    color: DARK_GRAY,
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 12,
    marginTop: 4,
  },
  startCard: {
    backgroundColor: WHITE,
    borderRadius: 20,
    padding: 22,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  startTitle: {
    color: DARK_GRAY,
    fontSize: 19,
    fontWeight: "800",
    marginBottom: 6,
  },
  startSub: {
    color: MEDIUM_GRAY,
    fontSize: 14,
    lineHeight: 20,
  },
  pillRow: {
    flexDirection: "row",
    gap: 10,
    justifyContent: "space-between",
  },
  pill: {
    flex: 1,
    backgroundColor: WHITE,
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: "center",
    gap: 8,
    shadowColor: "#000",
    shadowOpacity: 0.03,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
    marginHorizontal: 4,
  },
  pillEmoji: {
    width: 24,
    height: 24,
  },
  pillLabel: {
    color: DARK_GRAY,
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
  },
  listGroup: {
    backgroundColor: WHITE,
    borderRadius: 18,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.03,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 18,
    gap: 12,
  },
  listIcon: {
    height: 24,
    width: 24,
  },
  listLabel: {
    flex: 1,
    color: DARK_GRAY,
    fontSize: 15,
    fontWeight: "600",
  },
  listChevron: {
    color: "#c0c0c0",
    fontSize: 22,
  },
  divider: {
    height: 1,
    backgroundColor: "#00000070",
    marginTop: 25,
    width: 360,
  },
  logoutBtn: {
    backgroundColor: WHITE,
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 24,
    shadowColor: "#000",
    shadowOpacity: 0.03,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  logoutText: {
    color: RED,
    fontSize: 15,
    fontWeight: "700",
  },
  container: { flex: 1, backgroundColor: "#0D0D0D" },
  content: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 16,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconBtn: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  iconBtnText: { fontSize: 16 },
  title: {
    color: "#fff",
    fontSize: 28,
    fontWeight: "800",
  },
  subtitle: {
    color: "rgba(255,255,255,0.4)",
    fontSize: 14,
    marginTop: 2,
  },
  logoutBtnText: { color: "#F2816B", fontSize: 13, fontWeight: "700" },
  card: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    gap: 4,
  },
  cardEmoji: { fontSize: 32, marginBottom: 4 },
  cardTitle: { color: "#fff", fontSize: 17, fontWeight: "800" },
  cardSub: { color: "rgba(255,255,255,0.4)", fontSize: 13 },
});
