import { useMemo } from "react";
import { StyleSheet, useColorScheme } from "react-native";
import { useThemeStore } from "../../stores/themeStore";

/**
 * Shared palette + primitives modelled on the Settings "Connected Accounts"
 * block: the section title is plain text sitting *outside* (above) a white
 * card, and the card only holds the section content. Screens should reuse
 * these so every surface feels like the same product.
 *
 * ---------------------------------------------------------------------------
 * Dark mode
 * ---------------------------------------------------------------------------
 * The screens were written with light-mode hex values inside
 * `StyleSheet.create`. Instead of rewriting every sheet, a screen keeps its
 * sheet as-is and pulls it through the hook:
 *
 *   const styles = useThemedStyles(baseStyles);
 *
 * In dark mode those color values are remapped through the lookup tables at
 * the bottom of this file, so one stylesheet renders correctly in both themes.
 * New code should prefer the semantic tokens (`colors` / `darkColors`, reached
 * through `useThemeColors()`), which need no remapping at all.
 */
export const colors = {
  blue: "#305CDE",
  blueText: "#305CDE",
  fadedBlue: "#F0F3FF",
  bg: "#FBFBFF",
  white: "#FFFFFF",
  card: "#FFFFFF",
  surfaceAlt: "#F4F5FA",
  ink: "#171C2E",
  inkSoft: "#434654",
  muted: "#55596B",
  mutedLight: "#85899B",
  border: "#F1F1F6",
  borderStrong: "#ECECE7",
  placeholder: "#AEB2C2",
  red: "#D90000",
  redFill: "#FFD8D4",
  success: "#287A3E",
  successFill: "#EEF9F0",
  warning: "#B07A18",
  onBlue: "#FFFFFF",
} as const;

export type Palette = { [K in keyof typeof colors]: string };

export const darkColors: Palette = {
  blue: "#3F68E0",
  blueText: "#8AA5FF",
  fadedBlue: "#1E2740",
  bg: "#0E1016",
  white: "#FFFFFF",
  card: "#171A22",
  surfaceAlt: "#1D212B",
  ink: "#EEF1F7",
  inkSoft: "#C2C7D4",
  muted: "#B4BAC8",
  mutedLight: "#939AAB",
  border: "#262B36",
  borderStrong: "#333A47",
  placeholder: "#7E8697",
  red: "#FF8F80",
  redFill: "#3A2126",
  success: "#6FD08C",
  successFill: "#1C2F24",
  warning: "#E0A94A",
  onBlue: "#FFFFFF",
};

export const font = "Inter_400Regular";

export const ui = StyleSheet.create({
  /* White, softly shadowed surface used for every settings section */
  card: {
    padding: 20,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    gap: 12,
  },

  /*
    Section title that sits outside (above) a card, exactly like the settings connected account" block. The card below holds only content
  */
  heading: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.ink,
    fontFamily: font,
  },

  label: {
    marginLeft: 3,
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted,
    fontFamily: font,
  },

  /* Faded-blue input field (matches the connected-accounts inputs. */
  
  field: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.fadedBlue,
    borderRadius: 12,
    paddingHorizontal: 15,
    gap: 10,
  },

  fieldText: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 0,
    color: colors.ink,
    fontSize: 15,
    fontFamily: font,
  },

  /** Compact blue pill button (same recipe as the Connect button). */
  pillButton: {
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 13,
    backgroundColor: colors.blue,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.blue,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 7,
    elevation: 4,
  },

  pillButtonDisabled: {
    opacity: 0.4,
  },

  pillButtonText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: "700",
    fontFamily: font,
  },

  /** Full-width primary action (same recipe as the pill button). */
  button: {
    height: 52,
    borderRadius: 13,
    backgroundColor: colors.blue,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.blue,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 7,
    elevation: 4,
  },

  buttonDisabled: {
    opacity: 0.4,
  },

  buttonText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: "700",
    fontFamily: font,
  },
});

/* ------------------------------------------------------------------------- *
 * Theme resolution
 * ------------------------------------------------------------------------- */

/**
 * Resolves the active theme: an explicit "light"/"dark" choice from Settings
 * wins, otherwise the device appearance (`useColorScheme`) decides.
 */
export function useIsDark(): boolean {
  const systemScheme = useColorScheme();
  const preference = useThemeStore((s) => s.preference);

  if (preference === "dark") return true;
  if (preference === "light") return false;
  return systemScheme === "dark";
}

/** The active palette. Prefer this over reading `colors` directly. */
export function useThemeColors(): Palette {
  return useIsDark() ? darkColors : colors;
}

/** `barStyle` for `StatusBar`, so the status bar follows the theme. */
export function useStatusBarStyle(): "light-content" | "dark-content" {
  return useIsDark() ? "light-content" : "dark-content";
}

const DARK_ICON_TINT = { tintColor: darkColors.ink };

/**
 * Tint for the monochrome PNG glyphs in `src/app/assets/icons` (they are
 * painted near-black, which disappears on a dark surface). `null` in light
 * mode, where the original artwork is used untouched.
 */
export function useIconTint(): { tintColor: string } | null {
  return useIsDark() ? DARK_ICON_TINT : null;
}

/** `ui` for the active theme — section primitives follow the theme too. */
export function useUi(): typeof ui {
  return useThemedStyles(ui);
}

/**
 * Applies the active theme to a `StyleSheet.create` result. Light mode returns
 * the sheet untouched; dark mode returns a cached copy with every color value
 * remapped. Sheets are stable module-level objects, so the copy happens once.
 */
export function useThemedStyles<T extends object>(styles: T): T {
  const isDark = useIsDark();
  return useMemo(
    () => (isDark ? themedStyles(styles) : styles),
    [styles, isDark],
  );
}

/* ------------------------------------------------------------------------- *
 * Dark-mode remapping of legacy light-mode values
 * ------------------------------------------------------------------------- */

type ColorKind = "surface" | "text" | "border";

const COLOR_PROPS: Record<string, ColorKind> = {
  backgroundColor: "surface",
  color: "text",
  tintColor: "text",
  textDecorationColor: "text",
  borderColor: "border",
  borderTopColor: "border",
  borderBottomColor: "border",
  borderLeftColor: "border",
  borderRightColor: "border",
  borderStartColor: "border",
  borderEndColor: "border",
};

/**
 * Light-mode values used as a *surface* (backgroundColor) and their dark
 * counterparts. Values that already work on a dark screen (brand blue, accent
 * lime, status colors, black scrims / camera backgrounds) are deliberately
 * absent: unmapped values are left exactly as they are.
 */
const SURFACE_DARK: Record<string, string> = {
  "#FFFFFF": "#171A22", // cards, inputs, sheets
  "#FCFCFF": "#171A22",
  "#FBFBFF": "#0E1016", // page background
  "#F9F9FF": "#0E1016",
  "#0D0D0D": "#0E1016", // legacy "always dark" screens
  "#F4F5FA": "#1D212B",
  "#F5F5F8": "#1D212B",
  "#F0F0F0": "#1D212B",
  "#F1F5F9": "#22262F",
  "#F0F3FF": "#1E2740", // faded-blue fill
  "#EAF0FF": "#1E2740",
  "#E8EBFF": "#242E4A",
  "#E9EDFF": "#242E4A",
  "#DDE2FF": "#2A3555",
  "#E3E5F0": "#2A2F3A",
  "#C4C5D7": "#3A4150", // progress track
  "#FFF0F0": "#3A2126", // error fill
  "#FDECEC": "#3A2126",
  "#FCEBE8": "#3A2126",
  "#FFD8D4": "#3A2126",
  "#EEF9F0": "#1C2F24", // success fill
  "#EAF7EC": "#1C2F24",
  "#FFF4E0": "#33291A", // warning fill
  "#FFF7D6": "#33291A",
};

/**
 * Light-mode *text* colors and their dark counterparts. White stays white (it
 * is only used on blue or dark surfaces), as do the accent lime and the status
 * colors of the already-dark session screens.
 */
const TEXT_DARK: Record<string, string> = {
  // Primary ink
  "#000000": "#F2F5FA",
  "#0D0D0D": "#F2F5FA",
  "#111525": "#EEF1F7",
  "#111C2D": "#EEF1F7",
  "#141A2D": "#EEF1F7",
  "#17181C": "#EEF1F7",
  "#171A2B": "#EEF1F7",
  "#171C2E": "#EEF1F7",
  "#1A1A1A": "#EEF1F7",
  "#25262B": "#EEF1F7",
  // Body / labels
  "#303143": "#DDE2EE",
  "#303445": "#DDE2EE",
  "#303447": "#DDE2EE",
  "#434654": "#C2C7D4",
  "#545969": "#B4BAC8",
  "#555967": "#B4BAC8",
  "#55596B": "#B4BAC8",
  "#626575": "#AEB4C2",
  "#6B7280": "#A3AAB9",
  "#737689": "#98A0B0",
  "#747789": "#98A0B0",
  "#777B8C": "#98A0B0",
  // Meta / faint
  "#85899B": "#939AAB",
  "#8A8DA0": "#8F96A6",
  "#8A8FA0": "#8F96A6", // icon tintColor
  "#8D91A1": "#8F96A6",
  "#969AAA": "#8F96A6",
  "#9A9A9A": "#8F96A6",
  "#9A9DA6": "#8B92A3",
  "#A5A8B7": "#7F8697",
  "#AEB2C1": "#7F8697",
  "#B7B9C0": "#7F8697",
  "#C0C0C0": "#7F8697",
  // Brand blue as text
  "#0041C5": "#9FB4FF",
  "#305CDE": "#8AA5FF",
  "#4361EE": "#8AA5FF",
  // Semantic
  "#287A3E": "#6FD08C", // success
  "#6D9F24": "#A5D45A",
  "#B07A18": "#E0A94A",
  "#B26A00": "#E0A94A",
  "#D90000": "#FF8F80", // error
  "#E00000": "#FF8F80",
  "#C93636": "#FF8F80",
  "#C62828": "#FF8F80",
  "#F2534D": "#FF8F80",
  "#C85D4D": "#FF9A85",
  "#F2816B": "#FF9A85",
};

/** Light-mode borders and their dark counterparts. */
const BORDER_DARK: Record<string, string> = {
  "#F1F1F6": "#262B36",
  "#F0F1F6": "#262B36",
  "#F0F0F6": "#262B36",
  "#F0F0F7": "#262B36",
  "#F0F0EC": "#2A2F3A",
  "#ECECE7": "#2A2F3A",
  "#FBFBFF": "#0E1016",
  "#F0F3FF": "#243050",
  "#85899B": "#3A4150",
  "#305CDE": "#5C80F0", // selected option / focused field
  "#D8E0FB": "#2E3A54",
  "#D8E3FB": "#2E3A54",
  "#E3E5F0": "#2E3441",
  "#B9E2C0": "#2F5A3C", // success outline
  "#F3D6A0": "#5A4620", // warning outline
  "#EAD98A": "#5A5020",
  "#B9C8F5": "#33477A",
  "#EAF0FF": "#33477A",
  "#F2B9B9": "#5A2E2E", // error outline
};

const DARK_TABLES: Record<ColorKind, Record<string, string>> = {
  surface: SURFACE_DARK,
  text: TEXT_DARK,
  border: BORDER_DARK,
};

function normalizeHex(value: string): string {
  const upper = value.trim().toUpperCase();
  if (upper.length === 4 && upper.startsWith("#")) {
    return `#${upper[1]}${upper[1]}${upper[2]}${upper[2]}${upper[3]}${upper[3]}`;
  }
  return upper;
}

function darkenStyleObject(style: Record<string, unknown>) {
  let themed: Record<string, unknown> | null = null;

  for (const prop of Object.keys(style)) {
    const kind = COLOR_PROPS[prop];
    if (!kind) continue;

    const value = style[prop];
    if (typeof value !== "string" || !value.startsWith("#")) continue;

    const mapped = DARK_TABLES[kind][normalizeHex(value)];
    if (!mapped) continue;

    if (!themed) themed = { ...style };
    themed[prop] = mapped;
  }

  return themed ?? style;
}

const themedCache = new WeakMap<object, object>();

/** @see useThemedStyles — this is the cacheable, hook-free half. */
export function themedStyles<T extends object>(styles: T): T {
  const cached = themedCache.get(styles);
  if (cached) return cached as T;

  const themed: Record<string, unknown> = {};
  const source = styles as Record<string, unknown>;

  for (const key of Object.keys(source)) {
    const entry = source[key];
    themed[key] =
      entry && typeof entry === "object" && !Array.isArray(entry)
        ? darkenStyleObject(entry as Record<string, unknown>)
        : entry;
  }

  themedCache.set(styles, themed);
  return themed as T;
}
