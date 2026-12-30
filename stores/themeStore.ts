import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";

/*
 "system" follows the device appearance default; "light" / "dark" pin the app to one theme from Settings -> Appearance.
 */
export type ThemePreference = "system" | "light" | "dark";

const THEME_PREFERENCE_KEY = "dumalo.settings.theme";

function isThemePreference(value: unknown): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

async function writePreference(preference: ThemePreference) {
  try {
    await AsyncStorage.setItem(THEME_PREFERENCE_KEY, preference);
  } catch (err) {
    console.log("[Theme] Failed to save preference:", err);
  }
}

type ThemeState = {
  preference: ThemePreference;
  /* False until the stored preference has been read, theme still resolves */
  hydrated: boolean;
  setPreference: (preference: ThemePreference) => Promise<void>;
  hydrate: () => Promise<void>;
};

export const useThemeStore = create<ThemeState>((set) => ({
  preference: "system",
  hydrated: false,

  setPreference: async (preference) => {
    set({ preference });
    await writePreference(preference);
  },

  hydrate: async () => {
    try {
      const stored = await AsyncStorage.getItem(THEME_PREFERENCE_KEY);
      set(
        isThemePreference(stored)
          ? { preference: stored, hydrated: true }
          : { hydrated: true },
      );
    } catch (err) {
      console.log("[Theme] Failed to read preference:", err);
      set({ hydrated: true });
    }
  },
}));
