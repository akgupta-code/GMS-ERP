import "server-only";
import type { NextResponse } from "next/server";
import type { TableQuery } from "@/lib/api/table-query";
import { createErrorResponse } from "@/lib/api-utils";
import { authorizeMember } from "@/lib/auth/require-member";
import type { ApiResponse } from "@/types/api";

interface AcceptedMemberTableRead<T> {
  ok: true;
  /** The read's response, exactly as the Supabase call answers it. */
  result: T;
  /** The verified session user, for the route's database-error log. */
  userId: string;
}

interface RefusedMemberTableRead {
  /** The same answer the route's preamble gives today, in the same order. */
  error: NextResponse<ApiResponse<never>>;
  ok: false;
}

export type MemberTableRead<T> = AcceptedMemberTableRead<T> | RefusedMemberTableRead;

interface MemberTableReadInput<T> {
  /** The route's own 400 copy, answered when the parser refused the parameters. */
  invalidMessage: string;
  /** Already parsed, or `null` when the route's parser refused the parameters. */
  query: TableQuery | null;
  /** Starts the read; called only for a validated query, and only once. */
  read: (query: TableQuery) => PromiseLike<T>;
  request: Request;
}

/**
 * Runs a table read while the member check is still in flight, so the two round trips overlap
 * instead of following one another. The read starts before the API's own check answers, so the RPC
 * must enforce access itself: every table read calls `app_private.member_requires_aal2()` or
 * `member_session_ok()`, and both refuse a non-member, an inactive member and a member whose
 * factor rule requires AAL2 that this session has not reached.
 *
 * The preamble's order is kept exactly: the member check decides first, then the account pin, then
 * parameter validation, so a refused request answers with the same status, body and headers as
 * before and never reads a row.
 */
export async function authorizeMemberTableRead<T>({
  invalidMessage,
  query,
  read,
  request,
}: MemberTableReadInput<T>): Promise<MemberTableRead<T>> {
  const pending = query === null ? null : Promise.resolve(read(query));
  // A refused request abandons the read, so its rejection must never surface as unhandled.
  pending?.catch(() => undefined);

  const authorization = await authorizeMember();
  if (authorization.error) return { error: authorization.error, ok: false };
  if (request.headers.get("X-Expected-User-Id") !== authorization.session.userId) {
    return { error: accountChanged(), ok: false };
  }
  // A null query has no read; the two travel together.
  if (pending === null) {
    return { error: createErrorResponse("VALIDATION_ERROR", invalidMessage), ok: false };
  }

  return { ok: true, result: await pending, userId: authorization.session.userId };
}

function accountChanged() {
  return createErrorResponse("FORBIDDEN", "The active account changed. Reload and try again.", 403);
}
