import { logoutAndRedirect } from "@/lib/navigation";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthStore } from "../../../stores/authStore";
import { ExitConfirmationDialog } from "../../components/exitConfirmationDialog";
import ThemedIcon from "../../components/themedIcon";
import { supabase } from "../../lib/supabase";
import { useThemedStyles } from "../../lib/theme";
import { useExitConfirmation } from "../../lib/useExitConfirmation";
import { useNavigationLock } from "../../lib/useNavigationLock";

export default function AdminHome() {
  const styles = useThemedStyles(baseStyles);
  const { push, isLocked } = useNavigationLock();

  const fullName = useAuthStore((s) => s.fullName);

  const [stats, setStats] = useState({
    students: 0,
    faculty: 0,
    subjects: 0,
    sections: 0,
  });

  const loadStats = useCallback(async () => {
    const schoolId = useAuthStore.getState().schoolId;
    if (!schoolId) return;

    const [
      { count: students },
      { count: faculty },
      { count: subjects },
      { count: sections },
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .in("role", ["student", "student_council_officer"])
        .eq("school_id", schoolId),

      supabase
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .eq("role", "faculty")
        .eq("school_id", schoolId),

      supabase
        .from("subjects")
        .select("*", { count: "exact", head: true })
        .eq("school_id", schoolId),

      supabase
        .from("sections")
        .select("*", { count: "exact", head: true })
        .eq("school_id", schoolId),
    ]);

    setStats({
      students: students ?? 0,
      faculty: faculty ?? 0,
      subjects: subjects ?? 0,
      sections: sections ?? 0,
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [loadStats]),
  );

  const exit = useExitConfirmation({ onConfirm: logoutAndRedirect });

  const handleLogout = () => {
    exit.show();
  };

  function getGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return "Good Morning";
    if (hour < 18) return "Good Afternoon";
    return "Good Evening";
  }

  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  const menuGroups = [
    {
      label: "People",
      items: [
        {
          title: "Students",
          image: require("../assets/icons/students.png"),
          route: "/admin/students",
        },
        {
          title: "Faculty",
          image: require("../assets/icons/dude-whiteboard.png"),
          route: "/admin/faculty",
        },
        {
          title: "Assignments",
          image: require("../assets/icons/user-check.png"),
          route: "/admin/faculty-assignments",
        },
      ],
    },
    {
      label: "Classes",
      items: [
        {
          title: "Subjects",
          image: require("../assets/icons/book.png"),
          route: "/admin/subjects",
        },
        {
          title: "Sections",
          image: require("../assets/icons/gird.png"),
          route: "/admin/sections",
        },
        {
          title: "Events",
          image: require("../assets/icons/event.png"),
          route: "/admin/events",
        },
      ],
    },
    {
      label: "Records",
      items: [
        {
          title: "Audit Log",
          image: require("../assets/icons/spreadsheet.png"),
          route: "/admin/audit",
        },
        {
          title: "Reports",
          image: require("../assets/icons/Document.png"),
          route: "/admin/reports",
        },
      ],
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.root}>
        <StatusBar barStyle="light-content" />

        <View style={styles.header}>
          <Text style={styles.headerTitle}>Admin Home</Text>

          <View style={styles.greetingCard}>
            <Text style={styles.greetingText}>{getGreeting()}</Text>
            <Text style={styles.greetingName}>
              {fullName ?? "Administrator"}
            </Text>
            <Text style={styles.greetingDate}>{today}</Text>
          </View>
        </View>

        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.sectionLabel}>Overview</Text>

          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <View style={styles.statHeader}>
                <ThemedIcon
                  style={styles.statIcon}
                  source={require("../assets/icons/Users.png")}
                />
                <Text style={styles.statLabel}>Students</Text>
              </View>
              <Text style={styles.statNumber}>
                {stats.students.toLocaleString()}
              </Text>
            </View>

            <View style={styles.statBox}>
              <View style={styles.statHeader}>
                <ThemedIcon
                  style={styles.statIcon}
                  source={require("../assets/icons/personal-card.png")}
                />
                <Text style={styles.statLabel}>Faculty</Text>
              </View>
              <Text style={styles.statNumber}>
                {stats.faculty.toLocaleString()}
              </Text>
            </View>

            <View style={styles.statBox}>
              <View style={styles.statHeader}>
                <ThemedIcon
                  style={styles.statIcon}
                  source={require("../assets/icons/book.png")}
                />
                <Text style={styles.statLabel}>Subjects</Text>
              </View>
              <Text style={styles.statNumber}>
                {stats.subjects.toLocaleString()}
              </Text>
            </View>

            <View style={styles.statBox}>
              <View style={styles.statHeader}>
                <ThemedIcon
                  style={styles.statIcon}
                  source={require("../assets/icons/gird.png")}
                />
                <Text style={styles.statLabel}>Sections</Text>
              </View>
              <Text style={styles.statNumber}>
                {stats.sections.toLocaleString()}
              </Text>
            </View>
          </View>

          <Text style={styles.sectionLabel}>Management</Text>

          {menuGroups.map((group) => (
            <View key={group.label}>
              <Text style={styles.subLabel}>{group.label}</Text>
              <View style={styles.managementGrid}>
                {group.items.map((item) => (
                  <TouchableOpacity
                    key={item.route}
                    style={styles.managementCard}
                    activeOpacity={0.7}
                    onPress={() => push(item.route as any)}
                    disabled={isLocked}
                  >
                    <ThemedIcon
                      source={item.image}
                      style={styles.managementIcon}
                    />
                    <Text style={styles.managementText}>{item.title}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ))}

          <Text style={styles.sectionLabel}>System</Text>

          <View style={styles.systemCard}>
            <TouchableOpacity
              style={styles.systemRow}
              activeOpacity={0.7}
              onPress={() => push("/admin/settings" as any)}
              disabled={isLocked}
            >
              <View style={styles.systemLeft}>
                <ThemedIcon
                  style={styles.systemIcon}
                  source={require("../assets/icons/Settings.png")}
                />
                <Text style={styles.systemText}>Settings</Text>
              </View>
              <Text style={styles.systemChevron}>›</Text>
            </TouchableOpacity>

            <View style={styles.divider} />

            <TouchableOpacity
              style={styles.systemRow}
              activeOpacity={0.7}
              onPress={handleLogout}
            >
              <View style={styles.systemLeft}>
                <Text style={styles.logoutText}>Log Out</Text>
              </View>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>

      <ExitConfirmationDialog
        visible={exit.visible}
        title="Log out?"
        message="You'll be signed out and returned to the sign in screen."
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
const MUTED = "#55596B";
const TINT = "#F0F3FF";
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
    zIndex: 90,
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
  greetingDate: {
    color: MEDIUM_GRAY,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 8,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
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
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  statBox: {
    width: "48%",
    borderRadius: 18,
    backgroundColor: TINT,
    padding: 16,
    marginBottom: 12,
  },
  statHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  statIcon: {
    width: 20,
    height: 20,
  },
  statLabel: {
    fontSize: 13,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
    color: MUTED,
  },
  statNumber: {
    marginTop: 10,
    fontSize: 40,
    lineHeight: 46,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
    color: DARK_GRAY,
  },
  managementGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  subLabel: {
    color: MUTED,
    fontSize: 13,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
    marginBottom: 8,
    marginTop: 4,
  },
  managementCard: {
    width: "48%",
    borderRadius: 16,
    backgroundColor: WHITE,
    paddingVertical: 18,
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOpacity: 0.03,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  managementIcon: {
    width: 24,
    height: 24,
  },
  managementText: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
    color: DARK_GRAY,
  },
  systemCard: {
    backgroundColor: WHITE,
    borderRadius: 18,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.03,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
    marginBottom: 25,
  },
  systemRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  systemLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  systemIcon: {
    width: 24,
    height: 24,
  },
  systemText: {
    fontSize: 15,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
    color: DARK_GRAY,
  },
  systemChevron: {
    color: "#c0c0c0",
    fontSize: 22,
    fontFamily: "Inter_400Regular",
  },
  divider: {
    height: 1,
    backgroundColor: "#f0f0f0",
    marginLeft: 100,
  },
  logoutText: {
    fontSize: 15,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
    color: RED,
  },
});
