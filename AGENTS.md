# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v56.0.0/ before writing any code.

# UI rules for Attend-app (do not regress these)

- The design reference is the Settings "Connected Accounts" block
  (`src/components/linkGoogleAccount.tsx`): the section title is plain text
  (`ui.heading` from `src/lib/theme.ts`) sitting **outside / above** the white
  card. The card only holds the section content. Never move the title back
  inside the card, and do not add icon-box headers.
- Do not restyle `src/components/linkGoogleAccount.tsx` — it is the reference
  implementation and must stay as it is (including its original spacing).
- Cards use `ui.card` (white, radius 20, `#F1F1F6` border, 0/3 `.04` shadow,
  elevation 2, padding 20, gap 12) — the old `sectionCard` metrics.
- The Settings profile/identity block **stays inside a box (card)** and has
  **no round avatar circle** — the app has no profile photos, so no initials
  avatar placeholders there.
- All four role settings screens (`admin`, `faculty`, `student`,
  `faculty/student-council`) are thin wrappers around
  `src/components/settingsScreen.tsx`; change the shared file, not the wrappers.
- Tooling: type-check with `node_modules/.bin/tsc --noEmit`; formatting is
  Prettier defaults with CRLF (`node_modules/.bin/prettier --check --end-of-line crlf <files>`).
