import { createHash, randomBytes } from "node:crypto";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse } from "@/lib/api-utils";
import { requireMembership } from "@/lib/auth/require-membership";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { inviteCreateSchema } from "@/lib/validations/auth";

const MAX_BODY_BYTES = 65_536;

export async function GET() {
  const membership = await requireMembership("admin");
  if (!membership) return createErrorResponse("FORBIDDEN", "Not authorized.", 403);

  const [{ data: invites, error: inviteError }, { data: members, error: memberError }] =
    await Promise.all([
      supabaseAdmin
        .from("invite_links")
        .select("id, role, token, expires_at, created_at")
        .order("created_at", { ascending: false }),
      supabaseAdmin
        .from("memberships")
        .select("user_id, role, status, created_at, updated_at")
        .order("created_at", { ascending: true }),
    ]);

  if (inviteError || memberError) {
    logDatabaseError({
      error: inviteError ?? memberError,
      method: "GET",
      route: "/api/auth/invites",
      userId: membership.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Unable to load access settings.", 503);
  }

  const employees = await Promise.all(
    (members ?? []).map(async (member) => {
      const { data } = await supabaseAdmin.auth.admin.getUserById(member.user_id);
      return {
        createdAt: member.created_at,
        email: data.user?.email ?? "Unavailable",
        role: member.role,
        status: member.status,
        updatedAt: member.updated_at,
        userId: member.user_id,
      };
    })
  );

  return Response.json(
    { employees, invites: invites ?? [] },
    { headers: { "cache-control": "no-store" } }
  );
}

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return createErrorResponse("FORBIDDEN", "Not authorized.", 403);
  const membership = await requireMembership("admin");
  if (!membership) return createErrorResponse("FORBIDDEN", "Not authorized.", 403);

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge) return createErrorResponse("VALIDATION_ERROR", "Invite request is too large.", 413);
  if (body === null) return createErrorResponse("VALIDATION_ERROR", "Invalid request.", 400);
  const parsed = inviteCreateSchema.safeParse(body);
  if (!parsed.success)
    return createErrorResponse("VALIDATION_ERROR", "Invalid invite settings.", 400);

  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const validity = parsed.data.validityDays === null ? null : `${parsed.data.validityDays} days`;
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("create_invite_link", {
    p_role: parsed.data.role,
    p_token: token,
    p_token_hash: `\\x${tokenHash}`,
    p_validity: validity,
  });

  if (error || !data?.[0]) {
    logDatabaseError({
      error: error ?? "create_invite_link returned no invite",
      method: "POST",
      route: "/api/auth/invites",
      userId: membership.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Unable to create invite.", 503);
  }
  return Response.json(
    { invite: data[0], token },
    { headers: { "cache-control": "no-store" }, status: 201 }
  );
}
