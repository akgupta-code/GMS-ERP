import "server-only";
import { cache } from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { MembershipRole } from "@/types/membership";

export interface AuthorizedMembership {
  role: MembershipRole;
  userId: string;
}

export interface MembershipSession extends AuthorizedMembership {
  aal2: boolean;
  email: string | null;
  hasTotp: boolean;
  requiresMfa: boolean;
}

interface SessionStateRow {
  aal2: boolean;
  has_totp: boolean;
  member_role: string | null;
  member_status: string | null;
  requires_aal2: boolean;
  session_ok: boolean;
}

/**
 * Resolve authorization from the verified session and the database's own session rule, never
 * client state or metadata. `getUser()` validates and refreshes the token; `current_session_state()`
 * answers the role, status and MFA rule.
 *
 * `cache()` shares one call between a layout and the page below it within a single render, never
 * across requests or users.
 */
export const getMembershipSession = cache(async (): Promise<MembershipSession | null> => {
  const supabase = await createServerSupabaseClient();
  const [userResult, stateResult] = await Promise.all([
    supabase.auth.getUser(),
    supabase.rpc("current_session_state").single(),
  ]);

  const {
    data: { user },
    error: userError,
  } = userResult;
  if (userError || !user) return null;

  const state = stateResult.data as SessionStateRow | null;
  if (stateResult.error || !state) return null;
  if (state.member_status !== "active") return null;
  if (state.member_role !== "admin" && state.member_role !== "employee") return null;

  return {
    aal2: state.aal2,
    email: user.email ?? null,
    hasTotp: state.has_totp,
    requiresMfa: state.requires_aal2,
    role: state.member_role,
    userId: user.id,
  };
});

export async function requireMembership(
  requiredRole?: MembershipRole
): Promise<AuthorizedMembership | null> {
  const session = await getMembershipSession();
  if (!session || (requiredRole && session.role !== requiredRole)) return null;
  if (session.requiresMfa && !session.aal2) return null;
  return { role: session.role, userId: session.userId };
}
