import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Must stay byte-for-byte in sync with sign-student/index.ts and
// issue-student-pass/index.ts.
function canonicalString(p: Record<string, unknown>): string {
  return JSON.stringify({
    kind: p.kind ?? "attendance",
    passId: p.passId ?? null,
    studentId: p.studentId,
    fullName: p.fullName ?? null,
    schoolIdNo: p.schoolIdNo ?? null,
    schoolId: p.schoolId ?? null,
    role: p.role,
    issuedAt: p.issuedAt,
    expiresAt: p.expiresAt ?? null,
  });
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function verifySignature(
  payload: Record<string, unknown>,
  secret: string,
): Promise<boolean> {
  if (!payload || typeof payload.signature !== "string") return false;
  const expected = await hmacSha256Hex(secret, canonicalString(payload));
  return expected === payload.signature;
}

// supabase-js only auto-parses responses whose Content-Type is application/json;
// otherwise it returns the raw text, so always set the header explicitly.
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const ALLOWED_ROLES = new Set(["faculty", "admin", "student_council_officer"]);
const STUDENT_ROLES = new Set(["student", "student_council_officer"]);

Deno.serve(async (req) => {
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return json({ error: "Unauthorized" }, 401);
    }

    const supabaseUser = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const {
      data: { user },
    } = await supabaseUser.auth.getUser();
    if (!user) {
      return json({ error: "Unauthorized" }, 401);
    }

    const { data: callerProfile } = await supabaseUser
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    if (!callerProfile || !ALLOWED_ROLES.has(callerProfile.role)) {
      return json({ error: "Forbidden — faculty only" }, 403);
    }

    const body = await req.json();
    const student = body?.student as Record<string, unknown> | undefined;
    const sessionId = body?.sessionId ? String(body.sessionId) : "";
    const attendance = body?.attendance as Record<string, unknown> | undefined;
    if (!student || !sessionId || !attendance) {
      return json({ error: "Missing student, sessionId or attendance" }, 400);
    }

    // Rolling attendance QRs and printable passes are signed with separate
    // secrets so a leaked pass can't be used to mint attendance QRs (and vice
    // versa). The payload's `kind` selects which secret to verify with.
    const kind = String(student.kind ?? "attendance");
    const secret =
      kind === "pass"
        ? Deno.env.get("QR_PASS_SIGNING_SECRET")
        : Deno.env.get("QR_SIGNING_SECRET");
    if (!secret) {
      return json({ error: "Signing secret is not configured" }, 500);
    }

    // 1. Cryptographic verification of the student's personal QR code.
    if (!(await verifySignature(student, secret))) {
      return json({ valid: false, reason: "invalid_signature" });
    }

    // 2. Expiry check on the short-lived student token. Compare against the
    // scan timestamp rather than server "now" so teacher scans queued offline
    // are still accepted when the token was valid at the moment of scanning.
    const scannedAt = new Date(String(attendance.scanned_at)).getTime();
    const effectiveScanTime = Number.isFinite(scannedAt)
      ? scannedAt
      : Date.now();
    // Printable passes may be issued without an expiry (they're revoked
    // instead), so only enforce the timestamp when one is present.
    if (student.expiresAt != null && String(student.expiresAt) !== "") {
      const studentExpiresAt = new Date(String(student.expiresAt)).getTime();
      if (
        !Number.isFinite(studentExpiresAt) ||
        studentExpiresAt < effectiveScanTime
      ) {
        return json({ valid: false, reason: "expired" });
      }
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const studentId = String(student.studentId ?? "");
    const passId = String(student.passId ?? "");
    if (!studentId) {
      return json({ valid: false, reason: "student_not_found" });
    }
    if (kind === "pass" && !passId) {
      return json({ valid: false, reason: "invalid_signature" });
    }

    // 2b-4. The pass row, the caller's session and the authoritative student
    // profile are independent lookups, so they run in one parallel round trip
    // instead of three sequential ones (this is the scanner's hot path).
    // Validation below still runs in the original order.
    const [passRes, sessionRes, studentRes] = await Promise.all([
      kind === "pass"
        ? supabaseAdmin
            .from("student_passes")
            .select("id, student_id, revoked_at, expires_at")
            .eq("id", passId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      supabaseAdmin
        .from("sessions")
        .select(
          "id, faculty_id, school_id, session_type, section_id, created_at, expires_at, late_threshold_minutes",
        )
        .eq("id", sessionId)
        .maybeSingle(),
      supabaseAdmin
        .from("profiles")
        .select("id, full_name, student_number, school_id, role")
        .eq("id", studentId)
        .maybeSingle(),
    ]);

    const pass = passRes.data;
    const session = sessionRes.data;
    const studentProfile = studentRes.data;

    // 2b. Printable passes are long-lived, so the pass record must still exist
    // and must not have been revoked. Rolling attendance QRs have no row here.
    if (kind === "pass") {
      if (!pass) {
        return json({ valid: false, reason: "invalid_signature" });
      }
      if (pass.revoked_at) {
        return json({ valid: false, reason: "revoked" });
      }
      if (pass.student_id !== String(student.studentId ?? "")) {
        return json({ valid: false, reason: "invalid_signature" });
      }
      if (pass.expires_at) {
        const passExpiresAt = new Date(String(pass.expires_at)).getTime();
        if (
          !Number.isFinite(passExpiresAt) ||
          passExpiresAt < effectiveScanTime
        ) {
          return json({ valid: false, reason: "expired" });
        }
      }
    }

    // 3. Confirm the caller owns the session and it has not expired.
    if (!session) {
      return json({ valid: false, reason: "session_not_found" });
    }
    if (session.faculty_id !== user.id) {
      return json({ valid: false, reason: "not_session_owner" });
    }
    const sessionExpiresAt = new Date(String(session.expires_at)).getTime();
    if (
      Number.isFinite(sessionExpiresAt) &&
      sessionExpiresAt < effectiveScanTime
    ) {
      return json({ valid: false, reason: "session_expired" });
    }

    // 4. Authoritative student profile (never trust payload identity).
    if (!studentProfile) {
      return json({ valid: false, reason: "student_not_found" });
    }
    if (!STUDENT_ROLES.has(studentProfile.role)) {
      return json({ valid: false, reason: "not_a_student" });
    }

    // 5. Multi-tenant guard: student and session must share a school.
    if (
      session.school_id &&
      studentProfile.school_id &&
      session.school_id !== studentProfile.school_id
    ) {
      return json({ valid: false, reason: "wrong_school" });
    }

    const studentSummary = {
      id: studentProfile.id,
      fullName: studentProfile.full_name ?? "",
      schoolIdNo: studentProfile.student_number ?? null,
    };

    // 6+7. The roster check and the de-duplication lookup are independent, so
    // they run together; the results are still evaluated in the original order
    // (not_enrolled wins over duplicate).
    const needsRosterCheck =
      session.session_type === "class" && Boolean(session.section_id);

    const [enrollmentRes, existingRes] = await Promise.all([
      needsRosterCheck
        ? supabaseAdmin
            .from("section_enrollments")
            .select("id")
            .eq("section_id", String(session.section_id))
            .eq("student_id", studentId)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      supabaseAdmin
        .from("attendance")
        .select("id, status")
        .eq("session_id", String(session.id))
        .eq("student_id", studentId)
        .maybeSingle(),
    ]);

    if (needsRosterCheck && !enrollmentRes.error && !enrollmentRes.data) {
      return json({ valid: false, reason: "not_enrolled" });
    }

    const existing = existingRes.data;
    if (existing) {
      return json({
        valid: true,
        duplicate: true,
        attendance_id: existing.id,
        status: existing.status ?? "present",
        student: studentSummary,
      });
    }

    // 8. Derive late/present server-side (do not trust the client).
    const sessionStart = new Date(String(session.created_at)).getTime();
    const thresholdMs =
      Number(session.late_threshold_minutes ?? 10) * 60 * 1000;
    let status = "present";
    if (Number.isFinite(scannedAt) && Number.isFinite(sessionStart)) {
      status = scannedAt - sessionStart > thresholdMs ? "late" : "present";
    }

    // 9. Record attendance with the service role (idempotent upsert).
    const { error: upsertError } = await supabaseAdmin.from("attendance").upsert(
      {
        id: String(attendance.id),
        session_id: String(session.id),
        student_id: studentId,
        scanned_at: String(attendance.scanned_at),
        status,
        token_used: String(student.issuedAt ?? ""),
      },
      { onConflict: "id" },
    );

    if (upsertError) {
      return json({ error: upsertError.message }, 500);
    }

    return json({
      valid: true,
      attendance_id: attendance.id,
      status,
      student: studentSummary,
    });
  } catch (err) {
    return json({ error: String(err) }, 500);
  }
});
