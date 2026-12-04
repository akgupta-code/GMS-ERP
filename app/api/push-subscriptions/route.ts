import { logDatabaseError } from "@/lib/api/log-database-error";
import { authorizeMasterRead, authorizeMasterWrite } from "@/lib/api/master-request";
import { readBody } from "@/lib/api/read-body";
import { createErrorResponse, createSuccessResponse } from "@/lib/api-utils";
import { hasSameOriginRead } from "@/lib/auth/require-same-origin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  pushSubscriptionAlertsSchema,
  pushSubscriptionDeleteSchema,
  pushSubscriptionLookupSchema,
  pushSubscriptionSchema,
} from "@/lib/validations/push-subscription";
import type { PushAlerts } from "@/types/push-subscription";

const MAX_BODY_BYTES = 16_384;
const ROUTE = "/api/push-subscriptions";

interface AlertRow {
  approval_alerts: boolean;
  daybook_alerts: boolean;
}

function toPushAlerts(row: AlertRow): PushAlerts {
  return { approvalAlerts: row.approval_alerts, daybookAlerts: row.daybook_alerts };
}

/**
 * Records this browser's push subscription for the signed-in administrator. The endpoint is the
 * identity: a shared browser that signs in as another administrator moves the endpoint to them.
 * Only the switches the body names are written, so an existing endpoint keeps its other flags.
 */
export async function POST(request: Request) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Subscription request is too large.", 413);
  const parsed = pushSubscriptionSchema.safeParse(body);
  if (!parsed.success)
    return createErrorResponse("VALIDATION_ERROR", "Invalid push subscription.", 400);

  const flags: Partial<AlertRow> = {};
  if (parsed.data.approvalAlerts !== undefined) flags.approval_alerts = parsed.data.approvalAlerts;
  if (parsed.data.daybookAlerts !== undefined) flags.daybook_alerts = parsed.data.daybookAlerts;

  const { error } = await supabaseAdmin.from("push_subscriptions").upsert(
    {
      auth: parsed.data.keys.auth,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      updated_at: new Date().toISOString(),
      user_agent: request.headers.get("user-agent"),
      user_id: authorization.session.userId,
      ...flags,
    },
    { onConflict: "endpoint" }
  );
  if (error) {
    logDatabaseError({
      error,
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Unable to save notifications.", 503);
  }

  return createSuccessResponse(null, 201);
}

/**
 * This device's switches for the signed-in administrator, or `null` when the endpoint has no row
 * for them. The row is read only when it belongs to the caller.
 */
export async function GET(request: Request) {
  if (!hasSameOriginRead(request)) return createErrorResponse("FORBIDDEN", "Not authorized.", 403);
  const authorization = await authorizeMasterRead(request);
  if (authorization.error) return authorization.error;

  const parsed = pushSubscriptionLookupSchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams)
  );
  if (!parsed.success)
    return createErrorResponse("VALIDATION_ERROR", "Invalid push subscription.", 400);

  const { data, error } = await supabaseAdmin
    .from("push_subscriptions")
    .select("approval_alerts, daybook_alerts")
    .eq("endpoint", parsed.data.endpoint)
    .eq("user_id", authorization.session.userId)
    .maybeSingle();
  if (error) {
    logDatabaseError({
      error,
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Notification settings could not be loaded.", 503);
  }

  return createSuccessResponse(data ? toPushAlerts(data as AlertRow) : null);
}

/** Sets one or both switches on this device's row. The row must belong to the signed-in administrator. */
export async function PATCH(request: Request) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

  const { body, tooLarge } = await readBody(request, MAX_BODY_BYTES);
  if (tooLarge)
    return createErrorResponse("VALIDATION_ERROR", "Subscription request is too large.", 413);
  const parsed = pushSubscriptionAlertsSchema.safeParse(body);
  if (!parsed.success)
    return createErrorResponse(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid notification setting.",
      400
    );

  const flags: Partial<AlertRow> = {};
  if (parsed.data.approvalAlerts !== undefined) flags.approval_alerts = parsed.data.approvalAlerts;
  if (parsed.data.daybookAlerts !== undefined) flags.daybook_alerts = parsed.data.daybookAlerts;

  const { data, error } = await supabaseAdmin
    .from("push_subscriptions")
    .update(flags)
    .eq("endpoint", parsed.data.endpoint)
    .eq("user_id", authorization.session.userId)
    .select("approval_alerts, daybook_alerts");
  if (error) {
    logDatabaseError({
      error,
      method: request.method,
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Notification settings could not be saved.", 503);
  }
  const row = (data ?? [])[0] as AlertRow | undefined;
  if (!row) {
    return createErrorResponse("NOT_FOUND", "Notifications are not on for this device.", 404);
  }

  return createSuccessResponse(toPushAlerts(row));
}

/** Removes this browser's subscription from the signed-in administrator's devices. */
export async function DELETE(request: Request) {
  const authorization = await authorizeMasterWrite(request);
  if (authorization.error) return authorization.error;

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
      route: ROUTE,
      userId: authorization.session.userId,
    });
    return createErrorResponse("DATABASE_ERROR", "Unable to remove notifications.", 503);
  }

  return createSuccessResponse(null);
}
