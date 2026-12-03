import { logDatabaseError } from "@/lib/api/log-database-error";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse } from "@/lib/api-utils";
import { getMembershipSession } from "@/lib/auth/require-membership";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { verifyCurrentPassword } from "@/lib/auth/verify-current-password";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { passwordChangeSchema } from "@/lib/validations/auth";

const MAX_BODY_BYTES = 65_536;

/** Changes the password of a signed-in member. A reset from an email link uses `/api/auth/password/reset`. */
export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return createErrorResponse("FORBIDDEN", "Not authorized.", 403);
  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Password update request is too large.", 413);
  if (body === null)
    return createErrorResponse("VALIDATION_ERROR", "Invalid password update.", 400);
  const parsed = passwordChangeSchema.safeParse(body);
  if (!parsed.success)
    return createErrorResponse("VALIDATION_ERROR", "Invalid password update.", 400);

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

  const check = await verifyCurrentPassword({
    email: membership.email,
    password: parsed.data.currentPassword,
    userId: membership.userId,
  });
  if (check === "invalid")
    return createErrorResponse("VALIDATION_ERROR", "Current password is incorrect.", 400);
  if (check === "rate_limited")
    return createErrorResponse(
      "VALIDATION_ERROR",
      "Too many attempts. Wait a few minutes and try again.",
      429
    );
  if (check !== "valid")
    return createErrorResponse("VALIDATION_ERROR", "Password could not be updated.", 400);

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    logDatabaseError({
      error,
      method: "POST",
      route: "/api/auth/password",
      userId: membership.userId,
    });
    return createErrorResponse("VALIDATION_ERROR", "Password could not be updated.", 400);
  }
  return Response.json({ updated: true });
}
