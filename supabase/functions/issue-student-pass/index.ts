import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// The canonical field order is security-critical: sign-student,
// issue-student-pass and verify-student must stringify the exact same fields
// in the exact same order, otherwise the HMAC will never match.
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

// supabase-js only auto-parses responses whose Content-Type is application/json;
// otherwise it returns the raw text, so always set the header explicitly.
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const STUDENT_ROLES = new Set(["student", "student_council_officer"]);
const STAFF_ROLES = new Set(["admin", "faculty", "student_council_officer"]);
const DEFAULT_TTL_DAYS = 180;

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
      .select("role, school_id")
      .eq("id", user.id)
      .single();
    if (!callerProfile) {
      return json({ error: "Forbidden" }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const action = String(body?.action ?? "issue");
    const isStaff = STAFF_ROLES.has(callerProfile.role);

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // ---- revoke (admin only) ---------------------------------------------
    if (action === "revoke") {
      if (callerProfile.role !== "admin") {
        return json({ error: "Forbidden — admin only" }, 403);
      }
      const passId = body?.passId ? String(body.passId) : "";
      const studentId = body?.studentId ? String(body.studentId) : "";
      if (!passId && !studentId) {
        return json({ error: "Missing passId or studentId" }, 400);
      }
      let query = supabaseAdmin
        .from("student_passes")
        .update({ revoked_at: new Date().toISOString() })
        .is("revoked_at", null);
      query = passId
        ? query.eq("id", passId)
        : query.eq("student_id", studentId);
      const { data: revoked, error: revokeError } = await query.select("id");
      if (revokeError) {
        return json({ error: revokeError.message }, 500);
      }
      return json({ success: true, revoked: revoked?.length ?? 0 });
    }

    // ---- issue ------------------------------------------------------------
    const requestedStudentId = body?.studentId ? String(body.studentId) : "";
    const studentId = requestedStudentId || user.id;

    // Students may only fetch their own pass; staff (admin/faculty/council)
    // may issue for any student in their school.
    if (!isStaff && studentId !== user.id) {
      return json({ error: "Forbidden — you can only get your own pass" }, 403);
    }

    const { data: studentProfile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("id, role, full_name, student_number, school_id")
      .eq("id", studentId)
      .maybeSingle();
    if (profileError) {
      return json({ error: profileError.message }, 500);
    }
    if (!studentProfile || !STUDENT_ROLES.has(studentProfile.role)) {
      return json({ error: "Not a student account" }, 404);
    }

    // Multi-tenant guard: staff can only issue for their own school.
    if (
      isStaff &&
      studentId !== user.id &&
      callerProfile.school_id &&
      studentProfile.school_id &&
      callerProfile.school_id !== studentProfile.school_id
    ) {
      return json({ error: "Forbidden — different school" }, 403);
    }

    const secret = Deno.env.get("QR_PASS_SIGNING_SECRET");
    if (!secret) {
      return json({ error: "Pass signing secret is not configured" }, 500);
    }

    // Reuse the latest active (non-revoked, non-expired) pass so repeated
    // downloads return the same stable "duplicate original" signature.
    const nowMs = Date.now();
    const { data: existingPasses } = await supabaseAdmin
      .from("student_passes")
      .select("id, issued_at, expires_at")
      .eq("student_id", studentId)
      .is("revoked_at", null)
      .order("issued_at", { ascending: false });

    let pass = (existingPasses ?? []).find((p: Record<string, unknown>) => {
      if (!p.expires_at) return true;
      const t = new Date(String(p.expires_at)).getTime();
      return Number.isFinite(t) && t > nowMs;
    }) as { id: string; issued_at: string; expires_at: string | null } | undefined;

    if (!pass) {
      const envTtl = Number(Deno.env.get("QR_PASS_TTL_DAYS") ?? DEFAULT_TTL_DAYS);
      const ttlDays = body?.ttlDays != null ? Number(body.ttlDays) : envTtl;
      const expiresAt =
        Number.isFinite(ttlDays) && ttlDays > 0
          ? new Date(nowMs + ttlDays * 24 * 60 * 60 * 1000).toISOString()
          : null;

      const { data: inserted, error: insertError } = await supabaseAdmin
        .from("student_passes")
        .insert({
          student_id: studentId,
          school_id: studentProfile.school_id ?? null,
          label: body?.label ? String(body.label) : null,
          issued_at: new Date(nowMs).toISOString(),
          expires_at: expiresAt,
          created_by: user.id,
        })
        .select("id, issued_at, expires_at")
        .single();
      if (insertError || !inserted) {
        return json(
          { error: insertError?.message ?? "Could not create pass" },
          500,
        );
      }
      pass = inserted as {
        id: string;
        issued_at: string;
        expires_at: string | null;
      };
    }

    const payload = {
      kind: "pass",
      passId: pass.id,
      studentId: studentProfile.id,
      fullName: studentProfile.full_name ?? "",
      schoolIdNo: studentProfile.student_number ?? null,
      schoolId: studentProfile.school_id ?? null,
      role: studentProfile.role,
      issuedAt: pass.issued_at,
      expiresAt: pass.expires_at ?? null,
    };

    const signature = await hmacSha256Hex(secret, canonicalString(payload));
    return json({ ...payload, signature });
  } catch (err) {
    return json({ error: String(err) }, 500);
  }
});