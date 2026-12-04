import "server-only";
import type { NextResponse } from "next/server";
import { createErrorResponse } from "@/lib/api-utils";
import { authorizeAdmin } from "@/lib/auth/require-admin";
import { authorizeMember } from "@/lib/auth/require-member";
import type { MembershipSession } from "@/lib/auth/require-membership";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import type { ApiResponse } from "@/types/api";

interface AuthorizedMasterRequest {
  error: null;
  session: MembershipSession;
}

interface DeniedMasterRequest {
  error: NextResponse<ApiResponse<never>>;
}

/*
 * The guards the API routes share. Master and factory routes need an active administrator
 * (`authorizeMasterRead`, `authorizeMasterWrite`, `confirmMasterRead`). The day book needs any
 * active member (`authorizeMemberRead`, `authorizeMemberWrite`, `confirmMemberRead`). Each checks
 * its role's AAL2 rule and that `X-Expected-User-Id` matches the verified session user. Writes must
 * also come from the same origin. Reads check their origin in the route, before the guard.
 */

/** The guard every master read shares: an active admin with AAL2, pinned to the caller. */
export async function authorizeMasterRead(
  request: Request
): Promise<AuthorizedMasterRequest | DeniedMasterRequest> {
  const authorization = await authorizeAdmin();
  if (authorization.error) {
    return { error: authorization.error };
  }
  return expectedUser(request, authorization.session);
}

export async function authorizeMasterWrite(
  request: Request
): Promise<AuthorizedMasterRequest | DeniedMasterRequest> {
  if (!hasSameOrigin(request)) {
    return { error: createErrorResponse("FORBIDDEN", "Not authorized.", 403) };
  }
  return await authorizeMasterRead(request);
}

/** Re-check the session after a read, so a changed account cannot receive the payload. */
export async function confirmMasterRead(
  userId: string
): Promise<NextResponse<ApiResponse<never>> | null> {
  const recheck = await authorizeAdmin();
  if (recheck.error) {
    return recheck.error;
  }
  if (recheck.session.userId !== userId) {
    return accountChanged();
  }
  return null;
}

/** The guard every member read shares: an active member whose account has met its AAL2 rule. */
export async function authorizeMemberRead(
  request: Request
): Promise<AuthorizedMasterRequest | DeniedMasterRequest> {
  const authorization = await authorizeMember();
  if (authorization.error) {
    return { error: authorization.error };
  }
  return expectedUser(request, authorization.session);
}

export async function authorizeMemberWrite(
  request: Request
): Promise<AuthorizedMasterRequest | DeniedMasterRequest> {
  if (!hasSameOrigin(request)) {
    return { error: createErrorResponse("FORBIDDEN", "Not authorized.", 403) };
  }
  return await authorizeMemberRead(request);
}

/** Re-check the member session after a read, so a changed account cannot receive the payload. */
export async function confirmMemberRead(
  userId: string
): Promise<NextResponse<ApiResponse<never>> | null> {
  const recheck = await authorizeMember();
  if (recheck.error) {
    return recheck.error;
  }
  if (recheck.session.userId !== userId) {
    return accountChanged();
  }
  return null;
}

function expectedUser(
  request: Request,
  session: MembershipSession
): AuthorizedMasterRequest | DeniedMasterRequest {
  if (request.headers.get("X-Expected-User-Id") !== session.userId) {
    return { error: accountChanged() };
  }
  return { error: null, session };
}

function accountChanged() {
  return createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403);
}
