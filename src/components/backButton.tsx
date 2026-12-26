import { useRouter, type Href } from "expo-router";
import {
  Image,
  StyleSheet,
  TouchableOpacity,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useNavigationLock } from "../lib/useNavigationLock";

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
      <Image
        source={require("../app/assets/icons/back.png")}
        style={[{ width: size, height: size }, iconStyle]}
      />
    </TouchableOpacity>
  );
}

export default BackButton;

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
});
