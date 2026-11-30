import "server-only";
import { createErrorResponse } from "@/lib/api-utils";
import { getMembershipSession } from "@/lib/auth/require-membership";

export async function authorizeAdmin() {
  const session = await getMembershipSession();
  if (!session) {
    return { error: createErrorResponse("UNAUTHENTICATED", "Sign in to continue.", 401) } as const;
  }
  if (session.role !== "admin") {
    return {
      error: createErrorResponse("FORBIDDEN", "Administrator access is required.", 403),
    } as const;
  }
  if (!session.aal2) {
    return {
      error: createErrorResponse("FORBIDDEN", "Complete the administrator security check.", 403),
    } as const;
  }
  return { error: null, session } as const;
}
