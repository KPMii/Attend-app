# Attend-app (Dumalo)

Offline-first QR attendance app for students, faculty, student council, and admins.

## Stack and layout

- Expo SDK 58 / React Native 0.88 / React 19.3 / TypeScript 6 (strict). Read the versioned docs at https://docs.expo.dev/versions/v58.0.0/ before using SDK APIs.
- Expo Router routes live in `src/app/` (there is no root `app/`). `@/*` maps to `src/*`, but Zustand stores live at repo root `stores/`, not `src/stores`.
- `android/` and `ios/` are generated and gitignored; use `npx expo run:android` / `run:ios` or prebuild. Do not hand-edit generated native folders. Install native dependencies with `npx expo install`.
- NativeWind/Babel/Metro/Tailwind are wired up, but screens use React Native `StyleSheet` + `src/lib/theme.ts`; there are no `className` usages. Follow the existing StyleSheet/theme approach.
- Dark mode is persisted in `stores/themeStore.ts` (`dumalo.settings.theme`). Wrap legacy hex stylesheets with `useThemedStyles(baseStyles)` or use semantic tokens from `useThemeColors()` / `useUi()`. Raw colors missing from the remap tables in `src/lib/theme.ts` will not theme correctly.

## UI rules (do not regress)

- The design reference is the Settings "Connected Accounts" block (`src/components/linkGoogleAccount.tsx`): the section title is plain text (`ui.heading` from `src/lib/theme.ts`) sitting outside/above the white card. The card holds only section content. Never move titles inside cards or add icon-box headers.
- Do not restyle `src/components/linkGoogleAccount.tsx` — it is the reference implementation and must stay as it is, including its spacing.
- Cards use `ui.card` (white, radius 20, `#F1F1F6` border, 0/3 `.04` shadow, elevation 2, padding 20, gap 12).
- The Settings profile/identity block stays inside a card and has no round avatar circle — the app has no profile photos, so no initials avatar placeholders.
- All four role settings screens (`admin`, `faculty`, `student`, `faculty/student-council`) are thin wrappers around `src/components/settingsScreen.tsx`; change the shared file, not the wrappers.

## Auth, roles, security

- Client env is `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `.env` (ignored). The Supabase client is centralized in `src/lib/supabase.ts`. Never put service-role keys or QR signing secrets in the app bundle.
- Auth sessions persist via AsyncStorage on native and `localStorage` on web (the adapter is misleadingly named `ExpoSecureStoreAdapter`; it is not SecureStore). `stores/authStore.ts` caches the profile under AsyncStorage key `dumalo.auth.profile` so cold starts work offline.
- Roles (`student`, `faculty`, `student_council_officer`, `admin`) and permissions are hardcoded in `src/lib/permissions.ts`; role home mapping is in `src/lib/navigation.ts`. Route folder `faculty/student-council` is role `student_council_officer`, and those users may open `/student/qrcode` and `/student/debug-scan` for their own pass.
- Student login converts the student number to `${studentNumber.toLowerCase()}@students.attendapp.local` (`src/lib/auth.ts`); changing that domain breaks existing accounts/server assumptions.

## Offline and QR flow

- Native SQLite (`attendance.db`) schema/helpers are in `src/lib/db.native.ts`; schema changes use idempotent `ALTER TABLE` try/catch blocks. `src/lib/db.web.ts` is a web fallback: only subjects/sections are cached in AsyncStorage; sessions/attendance are not offline-capable on web.
- `src/app/_layout.tsx` calls `syncPendingQueue()` on mount, NetInfo reconnect, and foreground. `src/lib/syncQueue.ts` bulk-upserts sessions/token rotations and verifies queued attendance through edge functions `verify-student` (student QR/pass) or legacy `verify-session`; rejected records are marked synced to dequeue. Do not bypass server verification.
- `src/components/lazyCamera.tsx` and `src/components/lazyQRCode.tsx` intentionally use static imports so camera/QR code stay bundled for offline use; do not convert them back to dynamic `import()`.

## Supabase edge functions

- Deno functions live in `supabase/functions/`; root `tsconfig.json` excludes `supabase`, and `.vscode/settings.json` enables Deno there. Format/lint them with Deno tooling, not app `tsc`.
- `supabase/config.toml` sets `verify_jwt = false` for several functions; do not assume gateway JWT verification. Each function enforces its own auth (except public onboarding `create-organization`, which can be gated by `ORG_ONBOARDING_INVITE_REQUIRED` / `ORG_INVITE_CODE`).
- Server secrets include `QR_SIGNING_SECRET` (live/legacy QR), `QR_PASS_SIGNING_SECRET` (printable pass), and optional `QR_PASS_TTL_DAYS`. Keep them as Supabase secrets only.
- No `supabase/migrations/` directory is checked in, even though the README references a migration file.

## Commands and checks

- Dev: `npm start`; local native builds `npm run android` / `npm run ios`; web `npm run web`.
- Typecheck: `node_modules/.bin/tsc --noEmit` (root config excludes `supabase`).
- Format: Prettier defaults with CRLF: `node_modules/.bin/prettier --check --end-of-line crlf <files>`.
- Tests: Jest via `jest-expo` in `package.json` with `@testing-library/react-native` available; run `npm test`. No test files are currently checked in.
- Lint: `npm run lint` maps to `expo lint`, but no ESLint config is checked in; rely on typecheck/Prettier unless ESLint is set up.
