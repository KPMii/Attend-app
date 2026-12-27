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

// Personal QR codes are short-lived so a photographed code can't be reused
// indefinitely. The client re-signs well before this window elapses.
const STUDENT_QR_TTL_MS = 5 * 60 * 1000;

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

    // Build the payload from server-side profile values so a client can never
    // fabricate another student's identity.
    const { data: profile } = await supabaseUser
      .from("profiles")
      .select("role, full_name, student_number, school_id")
      .eq("id", user.id)
      .single();

    if (!profile || !STUDENT_ROLES.has(profile.role)) {
      return json({ error: "Forbidden — student only" }, 403);
    }

    const secret = Deno.env.get("QR_SIGNING_SECRET");
    if (!secret) {
      return json({ error: "Signing secret is not configured" }, 500);
    }

    const now = Date.now();
    const payload = {
      kind: "attendance",
      passId: null,
      studentId: user.id,
      fullName: profile.full_name ?? "",
      schoolIdNo: profile.student_number ?? null,
      schoolId: profile.school_id ?? null,
      role: profile.role,
      issuedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + STUDENT_QR_TTL_MS).toISOString(),
    };

    const signature = await hmacSha256Hex(secret, canonicalString(payload));
    return json({ ...payload, signature });
  } catch (err) {
    return json({ error: String(err) }, 500);
  }
});
