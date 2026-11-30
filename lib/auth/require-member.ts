import "server-only";
import { createErrorResponse } from "@/lib/api-utils";
import { getMembershipSession } from "@/lib/auth/require-membership";

/**
 * Read access: any active member can view block purchases, but a
 * member whose account requires MFA must have completed it. Admin-only writes still
 * use authorizeAdmin.
 */
export async function authorizeMember() {
  const session = await getMembershipSession();
  if (!session) {
    return { error: createErrorResponse("UNAUTHENTICATED", "Sign in to continue.", 401) } as const;
  }
  if (session.requiresMfa && !session.aal2) {
    return {
      error: createErrorResponse("FORBIDDEN", "Complete the account security check.", 403),
    } as const;
  }
  return { error: null, session } as const;
}
