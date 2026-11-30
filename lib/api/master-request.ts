import "server-only";
import type { NextResponse } from "next/server";
import { createErrorResponse } from "@/lib/api-utils";
import { authorizeAdmin } from "@/lib/auth/require-admin";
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

/**
 * The guard every master endpoint shares: an active admin membership, an AAL2 session,
 * and the `X-Expected-User-Id` header matching the verified session user. Writes must
 * also come from the same origin.
 */
export async function authorizeMasterRead(
  request: Request
): Promise<AuthorizedMasterRequest | DeniedMasterRequest> {
  const authorization = await authorizeAdmin();
  if (authorization.error) {
    return { error: authorization.error };
  }
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return { error: accountChanged() };
  }
  return { error: null, session: authorization.session };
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

function accountChanged() {
  return createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403);
}
