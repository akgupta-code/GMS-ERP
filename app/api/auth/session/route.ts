import { createErrorResponse } from "@/lib/api-utils";
import { getMembershipSession } from "@/lib/auth/require-membership";

export async function GET() {
  const session = await getMembershipSession();
  if (!session) return createErrorResponse("FORBIDDEN", "No active workspace membership.", 403);
  return Response.json(
    {
      aal2: session.aal2,
      hasTotp: session.hasTotp,
      requiresMfa: session.requiresMfa,
      role: session.role,
      userId: session.userId,
    },
    { headers: { "cache-control": "no-store" } }
  );
}
