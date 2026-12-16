import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { BackHandler } from "react-native";

type UseExitConfirmationOptions = {
  onConfirm: () => void | Promise<void>;
  enabled?: boolean;
};

/**
 * Shared exit-confirmation state + Android hardware back interception.
 *
 * The screen renders an <ExitConfirmationDialog> bound to the returned props.
 * Pressing the Android hardware back button while the screen is focused opens
 * the dialog (and is consumed, so the default back action does not run). While
 * the dialog itself is open, React Native's Modal captures the back press via
 * onRequestClose, which maps to `hide`.
 */
export function useExitConfirmation({
  onConfirm,
  enabled = true,
}: UseExitConfirmationOptions) {
  const [visible, setVisible] = useState(false);

  const show = useCallback(() => setVisible(true), []);
  const hide = useCallback(() => setVisible(false), []);

  const confirm = useCallback(() => {
    setVisible(false);
    void onConfirm();
  }, [onConfirm]);

  // Register only while this screen is focused so that screens below it in the
  // stack do not hijack the back button when a child screen (without a
  // handler) is on top.
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          setVisible(true);
          return true;
        },
      );
      return () => subscription.remove();
    }, [enabled]),
  );

  return { visible, show, hide, confirm };
}
