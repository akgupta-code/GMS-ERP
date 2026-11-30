import { logDatabaseError } from "@/lib/api/log-database-error";
import { createErrorResponse } from "@/lib/api-utils";
import { requireMembership } from "@/lib/auth/require-membership";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { inviteIdSchema } from "@/lib/validations/auth";

interface InviteRouteProps {
  params: Promise<{ inviteId: string }>;
}

export async function DELETE(_request: Request, { params }: InviteRouteProps) {
  if (!hasSameOrigin(_request)) return createErrorResponse("FORBIDDEN", "Not authorized.", 403);
  const membership = await requireMembership("admin");
  if (!membership) return createErrorResponse("FORBIDDEN", "Not authorized.", 403);
  const { inviteId } = await params;
  if (!inviteIdSchema.safeParse(inviteId).success) {
    return createErrorResponse("VALIDATION_ERROR", "Invalid invite.", 400);
  }
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.rpc("delete_invite_link", { p_invite_id: inviteId });
  if (error) {
    logDatabaseError({
      error,
      method: "DELETE",
      route: "/api/auth/invites/[inviteId]",
      userId: membership.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Unable to delete invite.", 503);
  }
  return new Response(null, { status: 204 });
}
