import { logDatabaseError } from "@/lib/api/log-database-error";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse } from "@/lib/api-utils";
import { hasRecoverySession } from "@/lib/auth/recovery-session";
import { getMembershipSession } from "@/lib/auth/require-membership";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { passwordResetSchema } from "@/lib/validations/auth";

const MAX_BODY_BYTES = 65_536;

/**
 * Sets a new password from a password-reset link. It takes no current password, so it accepts only a
 * recovery session; a password sign-in session is refused here and must use `/api/auth/password`.
 */
export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return createErrorResponse("FORBIDDEN", "Not authorized.", 403);
  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Password reset request is too large.", 413);
  if (body === null) return createErrorResponse("VALIDATION_ERROR", "Invalid password reset.", 400);
  const parsed = passwordResetSchema.safeParse(body);
  if (!parsed.success)
    return createErrorResponse("VALIDATION_ERROR", "Invalid password reset.", 400);

  const membership = await getMembershipSession();
  if (!membership)
    return createErrorResponse("UNAUTHENTICATED", "Sign in to an active workspace account.", 401);
  if (membership.requiresMfa && !membership.aal2) {
    return createErrorResponse(
      "FORBIDDEN",
      "Verify your authenticator before updating your password.",
      403
    );
  }
  if (!(await hasRecoverySession())) {
    return createErrorResponse("FORBIDDEN", "Use the reset link from your email.", 403);
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    logDatabaseError({
      error,
      method: "POST",
      route: "/api/auth/password/reset",
      userId: membership.userId,
    });
    return createErrorResponse("VALIDATION_ERROR", "Password could not be updated.", 400);
  }
  return Response.json({ updated: true });
}
