import { useRouter } from "expo-router";
import {
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuthStore } from "../../stores/authStore";
import { useNavigationLock } from "../lib/useNavigationLock";

import BackButton from "@/components/backButton";
import {
  colors,
  font,
  useStatusBarStyle,
  useThemedStyles,
  useUi,
} from "../lib/theme";

export default function RoleSelect() {
  const styles = useThemedStyles(baseStyles);
  const ui = useUi();
  const statusBarStyle = useStatusBarStyle();
  const { width } = useWindowDimensions();
  const logoWidth = Math.min(width * 0.52, 200);
  const logoHeight = logoWidth * 0.95;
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
      <View style={styles.topBar}>
        <BackButton fallbackHref="/" />
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Welcome</Text>
        <Text style={styles.subtitle}>
          Choose how you&apos;d like to sign in
        </Text>

        <Image
          source={require("./assets/logo.png")}
          style={{ width: logoWidth, height: logoHeight }}
          resizeMode="contain"
        />

        <View style={styles.actions}>
          <TouchableOpacity
            style={ui.button}
            onPress={() => chooseRole("/student/login")}
            disabled={isLocked}
            activeOpacity={0.85}
          >
            <Text style={ui.buttonText}>Student</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={ui.button}
            onPress={() => chooseRole("/faculty/login")}
            disabled={isLocked}
            activeOpacity={0.85}
          >
            <Text style={ui.buttonText}>Faculty</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => chooseRole("/onboarding")}
            disabled={isLocked}
            activeOpacity={0.85}
          >
            <Text style={styles.secondaryButtonText}>Create Organization</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  topBar: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingBottom: 32,
    gap: 14,
  },
  title: {
    color: colors.ink,
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: -0.5,
    textAlign: "center",
    fontFamily: font,
  },
  subtitle: {
    color: colors.mutedLight,
    fontSize: 15,
    textAlign: "center",
    fontFamily: font,
  },
  actions: {
    width: "100%",
    maxWidth: 320,
    gap: 12,
    marginTop: 4,
  },
  secondaryButton: {
    height: 52,
    borderRadius: 13,
    backgroundColor: colors.fadedBlue,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryButtonText: {
    color: colors.blue,
    fontSize: 15,
    fontWeight: "700",
    fontFamily: font,
  },
});
