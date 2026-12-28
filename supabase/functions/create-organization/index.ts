import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Self-service organization onboarding: creates the org and its first "head"
// account (role=admin, is_owner=true). Called from the mobile app before the
// head is signed in, so it runs without a JWT and uses the service-role key.
//
// Optional invite-code gate (off by default):
//   ORG_ONBOARDING_INVITE_REQUIRED=1  +  ORG_INVITE_CODE=<code>

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
}

// Best-effort in-memory rate limit (max 5 attempts / minute per IP + email).
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX = 5;
const attempts = new Map<string, number[]>();

function rateLimit(key: string): { allowed: boolean; retryAfterMs: number } {
  const now = Date.now();
  const recent = (attempts.get(key) ?? []).filter(
    (t) => now - t < RATE_WINDOW_MS,
  );
  if (recent.length >= RATE_MAX) {
    return { allowed: false, retryAfterMs: recent[0] + RATE_WINDOW_MS - now };
  }
  recent.push(now);
  attempts.set(key, recent);
  return { allowed: true, retryAfterMs: 0 };
}

async function rollback(
  // deno-lint-ignore no-explicit-any
  supabaseAdmin: any,
  ids: { orgId?: string; schoolId?: string; userId?: string },
) {
  // Unlink the profile from the school first so the schools row can be deleted
  // regardless of the ON DELETE action on profiles.school_id.
  if (ids.userId && ids.schoolId) {
    await supabaseAdmin
      .from("profiles")
      .update({ school_id: null })
      .eq("id", ids.userId);
  }
  if (ids.userId) {
    await supabaseAdmin.auth.admin.deleteUser(ids.userId);
  }
  if (ids.schoolId) {
    await supabaseAdmin.from("schools").delete().eq("id", ids.schoolId);
  }
  if (ids.orgId) {
    await supabaseAdmin.from("organizations").delete().eq("id", ids.orgId);
  }
}

Deno.serve(async (req) => {
  try {
    const body = await req.json().catch(() => ({}) as Record<string, unknown>);

    const name = String(body.name ?? "").trim();
    const rawSlug = String(body.slug ?? "").trim();
    const fullName = String(body.fullName ?? "").trim();
    const email = String(body.email ?? "")
      .trim()
      .toLowerCase();
    const password = String(body.password ?? "");
    const inviteCode = String(body.inviteCode ?? "").trim();

    // ---- validation --------------------------------------------------------
    if (name.length < 2 || name.length > 100) {
      return json({ error: "Organization name must be 2-100 characters" }, 400);
    }

    const slug = normalizeSlug(rawSlug || name);
    if (!/^[a-z0-9][a-z0-9-]{2,29}$/.test(slug)) {
      return json(
        {
          error:
            "Organization slug must be 3-30 lowercase letters, numbers, or hyphens",
        },
        400,
      );
    }

    if (fullName.length < 2) {
      return json({ error: "Your full name is required" }, 400);
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ error: "Enter a valid email address" }, 400);
    }

    if (password.length < 8) {
      return json({ error: "Password must be at least 8 characters" }, 400);
    }

    // ---- optional invite-code gate (off by default) ------------------------
    const inviteFlag = (
      Deno.env.get("ORG_ONBOARDING_INVITE_REQUIRED") ?? ""
    ).toLowerCase();
    const inviteRequired = ["1", "true", "yes"].includes(inviteFlag);
    if (inviteRequired) {
      const expected = Deno.env.get("ORG_INVITE_CODE") ?? "";
      if (!expected || inviteCode !== expected) {
        return json(
          {
            error: "A valid invite code is required to create an organization",
          },
          403,
        );
      }
    }

    // ---- rate limit --------------------------------------------------------
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const limited = rateLimit(`${ip}:${email}`);
    if (!limited.allowed) {
      const secs = Math.ceil(limited.retryAfterMs / 1000);
      return json({ error: `Too many attempts. Try again in ${secs}s.` }, 429);
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // ---- slug must be unique ----------------------------------------------
    const { data: existing } = await supabaseAdmin
      .from("organizations")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    if (existing) {
      return json({ error: "That organization URL is already taken" }, 409);
    }

    // ---- 1) create the head (auth) account --------------------------------
    // email_confirm is kept true (matching create-student / create-faculty) so
    // the app can sign the head in immediately after onboarding. Created first
    // so the backing schools row can record created_by = head account (the live
    // schools table has a uuid created_by column).
    const { data: authData, error: authError } =
      await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
    if (authError || !authData?.user) {
      return json(
        { error: authError?.message ?? "Could not create account" },
        400,
      );
    }
    const headId = authData.user.id;

    // ---- 2) create the organization ---------------------------------------
    const { data: org, error: orgError } = await supabaseAdmin
      .from("organizations")
      .insert({ name, slug })
      .select("id, slug")
      .single();
    if (orgError || !org) {
      await rollback(supabaseAdmin, { userId: headId });
      return json(
        { error: orgError?.message ?? "Could not create organization" },
        400,
      );
    }

    // ---- 3) create the backing school row ---------------------------------
    // In the live schema profiles.school_id (plus sessions/sections/subjects/
    // audit_logs.school_id) still references public.schools(id), not
    // organizations(id). Pointing profiles.school_id at a bare organizations
    // row therefore trips the profiles_school_id_fkey foreign key. Creating a
    // schools row with the SAME id keeps both tables interchangeable so every
    // existing school_id FK and RLS policy (my_school_id()) keeps working.
    const { data: existingSchool } = await supabaseAdmin
      .from("schools")
      .select("id")
      .eq("id", org.id)
      .maybeSingle();

    if (!existingSchool) {
      // The live schools table also has created_by (uuid), and code may be
      // unique. Try the richest payload first, then leaner / suffixed-code
      // variants, so an unknown NOT NULL column or a legacy school already
      // using the slug never blocks onboarding.
      const variants = [
        { id: org.id, name, code: slug, is_active: true, created_by: headId },
        { id: org.id, name, code: slug, is_active: true },
        {
          id: org.id,
          name,
          code: `${slug}-${org.id.slice(0, 8)}`,
          is_active: true,
          created_by: headId,
        },
        {
          id: org.id,
          name,
          code: `${slug}-${org.id.slice(0, 8)}`,
          is_active: true,
        },
      ];
      let schoolError: string | null = null;
      let schoolCreated = false;
      for (const variant of variants) {
        const { error } = await supabaseAdmin.from("schools").insert(variant);
        if (!error) {
          schoolCreated = true;
          break;
        }
        schoolError = error.message ?? String(error);
      }
      if (!schoolCreated) {
        await rollback(supabaseAdmin, { orgId: org.id, userId: headId });
        return json(
          { error: schoolError ?? "Could not create organization" },
          400,
        );
      }
    }

    // ---- 4) promote the head profile to owner/admin of this org -----------
    const { data: updated, error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({
        role: "admin",
        full_name: fullName,
        school_id: org.id,
        is_owner: true,
      })
      .eq("id", headId)
      .select("id");

    if (profileError || !updated || updated.length === 0) {
      // The handle_new_user trigger normally creates the profile row; fall
      // back to an explicit insert only if the row genuinely didn't exist.
      if (!profileError) {
        const { error: insertError } = await supabaseAdmin
          .from("profiles")
          .insert({
            id: headId,
            role: "admin",
            full_name: fullName,
            school_id: org.id,
            is_owner: true,
          });
        if (insertError) {
          await rollback(supabaseAdmin, {
            orgId: org.id,
            schoolId: org.id,
            userId: headId,
          });
          return json({ error: insertError.message }, 400);
        }
      } else {
        await rollback(supabaseAdmin, {
          orgId: org.id,
          schoolId: org.id,
          userId: headId,
        });
        return json({ error: profileError.message }, 400);
      }
    }

    // ---- 5) link the organization to its owner ----------------------------
    const { error: ownerError } = await supabaseAdmin
      .from("organizations")
      .update({ owner_id: headId })
      .eq("id", org.id);
    if (ownerError) {
      await rollback(supabaseAdmin, {
        orgId: org.id,
        schoolId: org.id,
        userId: headId,
      });
      return json({ error: ownerError.message }, 400);
    }

    return json({ success: true, organizationId: org.id, slug: org.slug }, 200);
  } catch (err) {
    return json({ error: String(err) }, 500);
  }
});
