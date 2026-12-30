import { useRouter } from "expo-router";
import {
  Image,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthStore } from "../../stores/authStore";
import { useNavigationLock } from "../lib/useNavigationLock";

import BackButton from "@/components/backButton";
import { useStatusBarStyle, useThemedStyles } from "../lib/theme";

export default function RoleSelect() {
  const styles = useThemedStyles(baseStyles);
  const statusBarStyle = useStatusBarStyle();
  const router = useRouter();
  const { guard, isLocked } = useNavigationLock();

  const chooseRole = (
    href: "/student/login" | "/faculty/login" | "/onboarding",
  ) =>
    guard(async () => {
      await useAuthStore.getState().logout();
      router.push(href as any);
    });

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={statusBarStyle} />
      <BackButton fallbackHref="/" style={styles.backButton} />
      <View style={styles.content}>
        <Text style={styles.title}>Welcome</Text>
        <Text style={styles.subtitle}>
          Choose how you&apos;d like to sign in
        </Text>

        <Image
          source={require("./assets/logo.png")}
          style={{
            width: 215,
            height: 210,
          }}
        />

        <TouchableOpacity
          style={[styles.card, styles.facultyCard]}
          onPress={() => chooseRole("/student/login")}
          disabled={isLocked}
        >
          <Text style={styles.cardText}>Student</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.card, styles.studentCard]}
          onPress={() => chooseRole("/faculty/login")}
          disabled={isLocked}
        >
          <Text style={styles.cardText}>Faculty</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.card, styles.orgCard]}
          onPress={() => chooseRole("/onboarding")}
          disabled={isLocked}
        >
          <Text style={[styles.cardText, styles.orgCardText]}>
            Create Organization
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9F9FF" },
  backButton: {
    position: "absolute",
    top: 16,
    left: 16,
    zIndex: 1,
    marginTop: 64,
    marginLeft: 16,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
    gap: 16,
  },
  title: {
    color: "#000000",
    fontSize: 48,
    fontWeight: "800",
    letterSpacing: -1,
    textAlign: "center",
  },
  subtitle: {
    color: "#6B7280",
    fontSize: 16,
    textAlign: "center",
    marginBottom: 24,
  },
  card: {
    borderRadius: 20,
    paddingHorizontal: 100,
    paddingVertical: 15,
    borderWidth: 1,
    alignItems: "center",
    gap: 6,
  },
  facultyCard: {
    backgroundColor: "#305CDE",
    borderColor: "rgba(200,240,77,0.25)",
  },
  studentCard: {
    backgroundColor: "#305CDE",
    borderColor: "rgba(255,255,255,0.1)",
  },
  cardText: { color: "#FFFFFF", fontSize: 13, fontWeight: "bold" },
  orgCard: {
    backgroundColor: "#FFFFFF",
    borderColor: "#D8E3FB",
  },
  orgCardText: { color: "#305CDE" },
});
