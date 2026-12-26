import { StyleSheet } from "react-native";

/**
 * Shared palette + primitives modelled on the Settings "Connected Accounts"
 * block: the section title is plain text sitting *outside* (above) a white
 * card, and the card only holds the section content. Screens should reuse
 * these so every surface feels like the same product.
 */
export const colors = {
  blue: "#305CDE",
  fadedBlue: "#F0F3FF",
  bg: "#FBFBFF",
  white: "#FFFFFF",
  ink: "#171C2E",
  muted: "#55596B",
  mutedLight: "#85899B",
  border: "#F1F1F6",
  red: "#D90000",
  redFill: "#FFD8D4",
  success: "#287A3E",
} as const;

export const font = "Inter_400Regular";

export const ui = StyleSheet.create({
  /** White, softly shadowed surface used for every settings section. */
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

  /**
   * Section title that sits *outside* (above) a `card`, exactly like the
   * Settings "Connected Accounts" block. The card below holds only content.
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

  /** Faded-blue input field (matches the connected-accounts inputs). */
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
