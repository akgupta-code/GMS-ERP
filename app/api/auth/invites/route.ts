import { createHash, randomBytes } from "node:crypto";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse } from "@/lib/api-utils";
import { requireMembership } from "@/lib/auth/require-membership";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { signProfileAvatars } from "@/lib/profiles/storage";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { inviteCreateSchema } from "@/lib/validations/auth";

const MAX_BODY_BYTES = 65_536;
const AUTH_USERS_PAGE_SIZE = 1000;

/** The part of a member's profile the People tab shows. */
interface MemberProfileRow {
  avatar_path: string | null;
  display_name: string | null;
  user_id: string;
}

/** Reads Auth user emails page by page, so the load costs one call per 1,000 accounts, not one per member. */
async function listAuthEmailsByUserId(): Promise<
  { emails: Map<string, string>; error: null } | { emails: null; error: unknown }
> {
  const emails = new Map<string, string>();
  for (let page = 1; ; page += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: Whether another page is needed depends on this page's length.
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({
      page,
      perPage: AUTH_USERS_PAGE_SIZE,
    });
    if (error) return { emails: null, error };
    for (const user of data.users) {
      if (user.email !== undefined) emails.set(user.id, user.email);
    }
    if (data.users.length < AUTH_USERS_PAGE_SIZE) return { emails, error: null };
  }
}

export async function GET() {
  const membership = await requireMembership("admin");
  if (!membership) return createErrorResponse("FORBIDDEN", "Not authorized.", 403);

  const [{ data: invites, error: inviteError }, { data: members, error: memberError }] =
    await Promise.all([
      supabaseAdmin
        .from("invite_links")
        .select("id, role, token, created_by, expires_at, created_at")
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

  const authEmails =
    members && members.length > 0
      ? await listAuthEmailsByUserId()
      : { emails: new Map<string, string>(), error: null };
  if (authEmails.emails === null) {
    logDatabaseError({
      error: authEmails.error,
      method: "GET",
      route: "/api/auth/invites",
      userId: membership.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Unable to load access settings.", 503);
  }

  const activeAdminIds = new Set(
    (members ?? [])
      .filter((member) => member.role === "admin" && member.status === "active")
      .map((member) => member.user_id)
  );

  // Names and pictures are the members' own, set on their profile. A read that fails leaves every
  // member on their email, so the table still loads. Invite creators are read too, so a creator
  // who is no longer a member still shows their name.
  const profileLog = { method: "GET", route: "/api/auth/invites", userId: membership.userId };
  const profileIds = [
    ...new Set([
      ...(members ?? []).map((member) => member.user_id),
      ...(invites ?? []).flatMap((invite) => (invite.created_by ? [invite.created_by] : [])),
    ]),
  ];
  const profileRead =
    profileIds.length > 0
      ? await supabaseAdmin
          .from("profiles")
          .select("user_id, display_name, avatar_path")
          .in("user_id", profileIds)
      : null;
  if (profileRead?.error) logDatabaseError({ error: profileRead.error, ...profileLog });
  const profileRows = (profileRead?.data ?? []) as MemberProfileRow[];
  const profiles = new Map(profileRows.map((row) => [row.user_id, row]));
  const avatarPaths = [...profiles.values()].flatMap((row) =>
    row.avatar_path ? [row.avatar_path] : []
  );
  const avatarUrls = await signProfileAvatars(avatarPaths, profileLog);

  const employees = (members ?? []).map((member) => {
    const profile = profiles.get(member.user_id);
    return {
      avatarUrl: profile?.avatar_path ? (avatarUrls.get(profile.avatar_path) ?? null) : null,
      createdAt: member.created_at,
      displayName: profile?.display_name ?? null,
      email: authEmails.emails.get(member.user_id) ?? "Unavailable",
      role: member.role,
      status: member.status,
      updatedAt: member.updated_at,
      userId: member.user_id,
    };
  });

  return Response.json(
    {
      employees,
      invites: (invites ?? []).map((invite) => {
        const createdByMe = invite.created_by === membership.userId;
        const creatorProfile = invite.created_by ? profiles.get(invite.created_by) : undefined;
        return {
          created_at: invite.created_at,
          created_by_avatar_url: creatorProfile?.avatar_path
            ? (avatarUrls.get(creatorProfile.avatar_path) ?? null)
            : null,
          created_by_display_name: creatorProfile?.display_name ?? null,
          created_by_email: invite.created_by
            ? (authEmails.emails.get(invite.created_by) ?? null)
            : null,
          created_by_me: createdByMe,
          creator_active: invite.created_by ? activeAdminIds.has(invite.created_by) : false,
          expires_at: invite.expires_at,
          id: invite.id,
          role: invite.role,
          token: createdByMe ? invite.token : null,
        };
      }),
    },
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
