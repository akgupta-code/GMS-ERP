import { logDatabaseError } from "@/lib/api/log-database-error";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { authorizeAdmin } from "@/lib/auth/require-admin";
import { hasSameOrigin } from "@/lib/auth/require-same-origin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  pushSubscriptionDeleteSchema,
  pushSubscriptionSchema,
} from "@/lib/validations/push-subscription";

const MAX_BODY_BYTES = 16_384;

/**
 * Records this browser's push subscription for the signed-in administrator. The endpoint is the
 * identity: a shared browser that signs in as another administrator moves the endpoint to them.
 */
export async function POST(request: Request) {
  const authorization = await authorizeAdmin();
  if (authorization.error) return authorization.error;
  if (!hasSameOrigin(request)) return createErrorResponse("FORBIDDEN", "Not authorized.", 403);

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Subscription request is too large.", 413);
  const parsed = pushSubscriptionSchema.safeParse(body);
  if (!parsed.success)
    return createErrorResponse("VALIDATION_ERROR", "Invalid push subscription.", 400);

  const { error } = await supabaseAdmin.from("push_subscriptions").upsert(
    {
      auth: parsed.data.keys.auth,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      updated_at: new Date().toISOString(),
      user_agent: request.headers.get("user-agent"),
      user_id: authorization.session.userId,
    },
    { onConflict: "endpoint" }
  );
  if (error) {
    logDatabaseError({
      error,
      method: request.method,
      route: "/api/push-subscriptions",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Unable to save notifications.", 503);
  }

  return createSuccessResponse(null, 201);
}

/** Removes this browser's subscription from the signed-in administrator's devices. */
export async function DELETE(request: Request) {
  const authorization = await authorizeAdmin();
  if (authorization.error) return authorization.error;
  if (!hasSameOrigin(request)) return createErrorResponse("FORBIDDEN", "Not authorized.", 403);

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Subscription request is too large.", 413);
  const parsed = pushSubscriptionDeleteSchema.safeParse(body);
  if (!parsed.success)
    return createErrorResponse("VALIDATION_ERROR", "Invalid push subscription.", 400);

  const { error } = await supabaseAdmin
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", parsed.data.endpoint)
    .eq("user_id", authorization.session.userId);
  if (error) {
    logDatabaseError({
      error,
      method: request.method,
      route: "/api/push-subscriptions",
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Unable to remove notifications.", 503);
  }

  return createSuccessResponse(null);
}
