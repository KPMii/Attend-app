# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

- **Faculty** — run attendance sessions, scan student QR passes, resume past sessions, export CSV. Primary operator of the core check-in workflow.
- **Students** — show a short-lived, cryptographically signed personal QR pass; scan in to classes and events; view own attendance.
- **Student council officers** — run event attendance (not class sessions), view event history, export own reports, issue their own pass.
- **Administrators** — manage the school directory (students, faculty, subjects, sections), faculty assignments, dashboard, audit log, and CSV reports.

Deployment context: broad education market (not tied to a single region or school); offline capability is a differentiator for unreliable connectivity rather than a single-deployment requirement.

## Product Purpose

Replace manual/paper attendance with QR-based check-in and automatically produce attendance records and exportable reports. Success means faculty spend seconds per check-in instead of a roll-call, and admins get trustworthy, report-ready attendance data without transcription.

## Positioning

Attendance that is trustworthy and always available: a cryptographically signed QR pass is verified server-side, and the whole flow keeps working offline with a local queue that syncs when connectivity returns. A neighboring product could copy the QR scan but not the offline-first, server-authoritative verification loop.

## Operating Context

Used live in classrooms and events, on the faculty/admins' phones as the scanner and the student's phone as the pass. Connectivity may be absent mid-session; records must sync later without data loss. Reports (CSV) are consumed for grading, compliance, and administration.

## Capabilities and Constraints

- Four roles: `student`, `faculty`, `student_council_officer`, `admin`, with hardcoded permission sets (`src/lib/permissions.ts`) and role-home routing (`src/lib/navigation.ts`).
- Students sign in with `${studentNumber}@students.attendapp.local`; changing that domain breaks accounts and server assumptions.
- Faculty sessions are 60 minutes with a 10-minute late cutoff; late detection on the student pass.
- Offline: native SQLite (`src/lib/db.native.ts`) caches subjects/sections and the attendance sync queue; web has a reduced fallback (`src/lib/db.web.ts`). `syncPendingQueue()` runs on mount, reconnect, and foreground.
- Server verification is authoritative — attendance is only confirmed through Supabase edge functions (`verify-student` / `verify-session`); rejected records are dequeued, never locally approved.
- QR signing uses server secrets (`QR_SIGNING_SECRET`, `QR_PASS_SIGNING_SECRET`, optional `QR_PASS_TTL_DAYS`); never shipped in the client bundle.
- Self-serve organization onboarding (`create-organization`) is open by default, optionally gated by invite code.
- Client env: `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `.env`.

## Brand Commitments

- Name: **Dumalo** (Tagalog for "to attend").
- Logo: `src/app/assets/logo.png`.
- The faculty scanner is blue-themed — treat as a binding visual commitment.
- Copyright: © 2026 KPMua.

## Evidence on Hand

- `README.md` — product positioning, full feature list, edge-function/secret inventory, onboarding notes.
- `AGENTS.md` — architecture, stack, UI rules, auth/offline/QR flow, edge-function and command guidance.
- `src/lib/permissions.ts` — role/permission matrix.
- `src/lib/navigation.ts` — role-home mapping.
- `src/app/` — routes for all four role surfaces (student, faculty, student-council, admin) plus auth/onboarding.

No user interviews, support logs, or product telemetry are available; deployment evidence is limited to the codebase and docs.

## Product Principles

1. **Offline-first, verified later** — the check-in must work with no network; the record is only trusted after server verification and sync.
2. **The record is the product** — tamper-evident, server-authoritative attendance data is what reports, grading, and compliance depend on.
3. **Fast at the point of scan** — the core loop (show pass → scan → confirm) must be near-instant for high-throughput classes and events.
4. **A clear surface per role** — each role gets a focused, permission-scoped experience; never blur student, faculty, council, and admin duties.
