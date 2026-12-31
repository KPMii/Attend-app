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
            <View style={styles.startContent}>
              <Text style={styles.startTitle}>Show My QR Code</Text>
              <Text style={styles.startSub}>
                Let your instructor scan your personal QR to record your
                attendance.
              </Text>
            </View>
            <Text style={styles.startChevron}>›</Text>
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

const BLUE = "#305CDE";
const WHITE = "#FFFFFF";
const LIGHT_GRAY = "#FBFBFF";
const DARK_GRAY = "#1a1a1a";
const MEDIUM_GRAY = "#55596B";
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
  headerTitle: {
    color: WHITE,
    fontSize: 26,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    textAlign: "center",
    marginTop: 52,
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
    fontFamily: "Inter_400Regular",
  },
  greetingName: {
    color: DARK_GRAY,
    fontSize: 18,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    marginTop: 2,
  },
  greetingMeta: {
    color: DARK_GRAY,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  greetingDate: {
    color: MEDIUM_GRAY,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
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
    fontFamily: "Inter_800ExtraBold",
    marginBottom: 12,
    marginTop: 4,
  },
  startCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: BLUE,
    borderRadius: 20,
    padding: 22,
    shadowColor: BLUE,
    shadowOpacity: 0.2,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  startContent: {
    flex: 1,
    gap: 6,
  },
  startTitle: {
    color: WHITE,
    fontSize: 19,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
  },
  startSub: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    lineHeight: 20,
  },
  startChevron: {
    color: WHITE,
    fontSize: 28,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
    marginLeft: 12,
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
    fontFamily: "Inter_600SemiBold",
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
    fontFamily: "Inter_600SemiBold",
  },
  listChevron: {
    color: "#c0c0c0",
    fontSize: 22,
    fontFamily: "Inter_400Regular",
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
    fontFamily: "Inter_700Bold",
  },
});
