<div align="center">

<img src="./src/app/assets/logo.png" width="120" alt="Dumalo Logo">

# Dumalo

**QR-powered attendance, reimagined for modern classrooms.**

![React Native](https://img.shields.io/badge/React_Native-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Expo SDK 58](https://img.shields.io/badge/Expo_SDK_58-000020?style=for-the-badge&logo=expo&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Expo Router](https://img.shields.io/badge/Expo_Router-000020?style=for-the-badge&logo=expo&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-443E38?style=for-the-badge)
![Zod](https://img.shields.io/badge/Zod-3E67B1?style=for-the-badge&logo=zod&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![expo-camera](https://img.shields.io/badge/expo--camera-000020?style=for-the-badge&logo=expo&logoColor=white)

</div>

---

## What is Dumalo?

Dumalo is an offline-first attendance management system for students, faculty, and administrators. Students show a short-lived, cryptographically signed personal QR code; faculty scan it with the blue-themed scanner — even without internet — and attendance is verified server-side and synced when connectivity returns.

## Features

- **Students** — personal signed QR pass, auto re-signing while open, late detection
- **Faculty** — student QR scanner, 60-minute sessions with a 10-minute late cutoff, Resume Scan from session history, CSV exports
- **Administrators** — dashboard, directory management, faculty assignments, audit log, CSV reports
- **Security** — HMAC-SHA256 signed QR payloads, server-authoritative verification, rate limiting, role-based access and RLS

## Tech Stack

React Native 0.88 · Expo SDK 58 · TypeScript · Expo Router · Zustand · Zod · Supabase (Auth, PostgreSQL, Edge Functions) · expo-sqlite · expo-camera + react-native-qrcode-svg · NetInfo (offline sync) · expo-file-system + expo-sharing (CSV export)

## Getting Started

```bash
npm install
npx expo start
```

Create a `.env` file with:

```bash
EXPO_PUBLIC_SUPABASE_URL=...
EXPO_PUBLIC_SUPABASE_ANON_KEY=...
```

Edge functions (`sign-student`, `verify-student`, `issue-student-pass`, plus `create-student`, `create-faculty`, `delete-account`, `verify-session`) use the secret `QR_SIGNING_SECRET`; printable passes (`issue-student-pass`, and pass verification in `verify-student`) additionally require `QR_PASS_SIGNING_SECRET`. Optionally set `QR_PASS_TTL_DAYS` (default `180`; `0` issues no-expiry, revocation-only passes). `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are provided by Supabase.

Self-serve organization onboarding (`create-organization`) is open by default. Run the `20261227000200_organizations.sql` migration so each `organizations` row gets the matching `schools` row its `school_id` foreign keys require (idempotent; also backfills existing organizations). To gate onboarding behind an invite code, set `ORG_ONBOARDING_INVITE_REQUIRED=1` and `ORG_INVITE_CODE=<code>` as Supabase secrets.

## 📄 License

© 2026 KPMua. All Rights Reserved. See [LICENSE](LICENSE).
