import { HOME_PATH, TRACE_PATH } from "@/constants/erp-navigation";
import type { MembershipRole } from "@/types/membership";

/** The session facts the workspace gate decides on; the same shape the token and the database answer in. */
export interface WorkspaceSessionState {
  aal2: boolean;
  hasTotp: boolean;
  requiresMfa: boolean;
  role: MembershipRole;
}

/** The `current_session_state()` row, restated here because the proxy must not import the server-only session module. */
export interface SessionStateRow {
  aal2: boolean;
  has_totp: boolean;
  member_role: string | null;
  member_status: string | null;
  requires_aal2: boolean;
  session_ok: boolean;
}

/**
 * Where a visitor must go before a workspace page renders, or null when the page may render.
 *
 * This is the rule the root layout used to apply on the server: no session leaves for the sign-in
 * screen, and a member held below AAL2 either enrols (an admin without an authenticator) or signs
 * in again. It is optimistic: every API route re-checks through `requireMembership()`.
 */
export function workspaceRedirect(state: WorkspaceSessionState | null): string | null {
  if (!state) return "/login";
  if (!state.requiresMfa || state.aal2) return null;
  return state.role === "admin" && !state.hasTotp ? "/settings/security" : "/login";
}

/** The pages only an administrator may open. */
const ADMIN_ONLY_PAGES = [TRACE_PATH] as const;

/** Where a member who is not an administrator is sent from an administrator-only page, or null when the page may render. The API reads refuse the same way; this keeps the page itself shut. */
export function adminPageRedirect(
  pathname: string,
  state: WorkspaceSessionState | null
): string | null {
  if (!state || state.role === "admin") return null;
  const adminOnly = ADMIN_ONLY_PAGES.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );
  return adminOnly ? HOME_PATH : null;
}

/**
 * The state the access token's claims carry: `null` when the token names no active membership, and
 * `undefined` when the token has no `app_role` claim at all, which means the access-token hook is
 * not enabled yet and the caller must fall back to the database's own answer.
 */
export function workspaceStateFromClaims(
  claims: Record<string, unknown>
): WorkspaceSessionState | null | undefined {
  const role: unknown = claims.app_role;
  if (role === undefined) return undefined;
  // A token whose hook ran always names a role, or JSON null without an active membership.
  if (role !== "admin" && role !== "employee") return null;
  return {
    aal2: claims.aal === "aal2",
    hasTotp: claims.app_has_totp === true,
    requiresMfa: claims.app_requires_aal2 === true,
    role,
  };
}

/** The database's session rule as the proxy fallback reads it, mapped exactly like `getMembershipSession()`. */
export function workspaceStateFromSessionRow(
  row: SessionStateRow | null
): WorkspaceSessionState | null {
  if (!row) return null;
  if (row.member_status !== "active") return null;
  if (row.member_role !== "admin" && row.member_role !== "employee") return null;
  return {
    aal2: row.aal2,
    hasTotp: row.has_totp,
    requiresMfa: row.requires_aal2,
    role: row.member_role,
  };
}
