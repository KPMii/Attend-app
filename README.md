<div align="center">

<img src="./src/app/assets/logo.png" width="120" alt="Dumalo Logo">

# Dumalo

**QR-powered attendance, reimagined for modern classrooms.**

[![React Native](https://img.shields.io/badge/React_Native-20232A?style=flat&logo=react&logoColor=61DAFB)](https://reactnative.dev/)
[![Expo](https://img.shields.io/badge/Expo-000020?style=flat&logo=expo&logoColor=white)](https://expo.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=flat&logo=supabase&logoColor=white)](https://supabase.com/)

> ✅ **Research closed**
>
> The research phase of this project is concluded and this repository is now closed. No further features, updates, or maintenance are planned.

</div>

---

## 📖 What is Dumalo?

Dumalo is an offline-first attendance management system for students, faculty, and administrators. Students show a short-lived, cryptographically signed personal QR code; faculty scan it with the blue-themed scanner — even without internet — and attendance is verified server-side and synced when connectivity returns.

## ✨ Features

- **Students** — personal signed QR pass, auto re-signing while open, late detection
- **Faculty** — student QR scanner, 60-minute sessions with a 10-minute late cutoff, Resume Scan from session history, CSV exports
- **Administrators** — dashboard, directory management, faculty assignments, audit log, CSV reports
- **Security** — HMAC-SHA256 signed QR payloads, server-authoritative verification, rate limiting, role-based access and RLS

## 🧰 Tech Stack

React Native · Expo SDK 57 · TypeScript · Expo Router · NativeWind · Zustand · Supabase (Auth, PostgreSQL, Edge Functions) · expo-sqlite · expo-camera + react-native-qrcode-svg

## 🚀 Getting Started

```bash
npm install
npx expo start
```

Create a `.env` file with:

```bash
EXPO_PUBLIC_SUPABASE_URL=...
EXPO_PUBLIC_SUPABASE_ANON_KEY=...
```

Edge functions (`sign-student`, `verify-student`, plus `create-student`, `create-faculty`, `delete-account`, `verify-session`) use the secret `QR_SIGNING_SECRET`. `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are provided by Supabase.

## 📄 License

© 2026 KPMua. All Rights Reserved. See [LICENSE](LICENSE).
