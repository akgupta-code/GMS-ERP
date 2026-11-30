import { z } from "zod";
import { logDatabaseError } from "@/lib/api/log-database-error";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse } from "@/lib/api-utils";
import { requireMembership } from "@/lib/auth/require-membership";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { membershipStatusSchema } from "@/lib/validations/auth";

const MAX_BODY_BYTES = 65_536;

interface MembershipRouteProps {
  params: Promise<{ userId: string }>;
}

export async function PATCH(request: Request, { params }: MembershipRouteProps) {
  if (!hasSameOrigin(request)) return createErrorResponse("FORBIDDEN", "Not authorized.", 403);
  const membership = await requireMembership("admin");
  if (!membership) return createErrorResponse("FORBIDDEN", "Not authorized.", 403);
  const { userId } = await params;
  if (!z.uuid().safeParse(userId).success) {
    return createErrorResponse("VALIDATION_ERROR", "Invalid account.", 400);
  }
  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Membership request is too large.", 413);
  if (body === null) return createErrorResponse("VALIDATION_ERROR", "Invalid request.", 400);
  const parsed = membershipStatusSchema.safeParse(body);
  if (!parsed.success) return createErrorResponse("VALIDATION_ERROR", "Invalid status.", 400);
  if (
    parsed.data.status === "suspended" &&
    userId.toLowerCase() === membership.userId.toLowerCase()
  ) {
    return createErrorResponse("FORBIDDEN", "You cannot suspend your own account.", 403);
  }
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.rpc("set_membership_status", {
    p_status: parsed.data.status,
    p_user_id: userId,
  });
  if (error) {
    const lastAdmin = error.message.includes("last active admin");
    if (!lastAdmin) {
      logDatabaseError({
        error,
        method: "PATCH",
        route: "/api/auth/memberships/[userId]",
        userId: membership.userId,
      });
    }
    return createErrorResponse(
      lastAdmin ? "CONFLICT" : "DATABASE_ERROR",
      lastAdmin ? error.message : "Unable to update membership.",
      lastAdmin ? 409 : 503
    );
  }
  return new Response(null, { status: 204 });
}
