import { useRouter, type Href } from "expo-router";
import {
  StyleSheet,
  TouchableOpacity,
  ImageStyle,
  StyleProp,
  ViewStyle,
} from "react-native";
import { useNavigationLock } from "../lib/useNavigationLock";
import { useThemedStyles } from "../lib/theme";
import ThemedIcon from "./themedIcon";

export type BackButtonProps = {
  onPress?: () => void;
  fallbackHref?: Href;
  size?: number;
  style?: StyleProp<ViewStyle>;
  iconStyle?: StyleProp<ImageStyle>;
  accessibilityLabel?: string;
};

export function BackButton({
  onPress,
  fallbackHref,
  size = 24,
  style,
  iconStyle,
  accessibilityLabel = "Go back",
}: BackButtonProps) {
  const styles = useThemedStyles(baseStyles);
  const router = useRouter();
  const { back, replace, isLocked } = useNavigationLock();

  const handlePress = () => {
    if (onPress) {
      if (isLocked) return;
      onPress();
      return;
    }

    if (router.canGoBack()) {
      back();
    } else if (fallbackHref) {
      replace(fallbackHref);
    }
  };

  return (
    <TouchableOpacity
      style={[styles.button, style]}
      onPress={handlePress}
      disabled={isLocked}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
    >
      <ThemedIcon
        source={require("../app/assets/icons/back.png")}
        style={[{ width: size, height: size }, iconStyle]}
      />
    </TouchableOpacity>
  );
}

export default BackButton;

const baseStyles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
});
