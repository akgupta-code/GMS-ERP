import "server-only";
import { sendNotification, setVapidDetails } from "web-push";
import { env } from "@/env";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** The per-device switch a notification is sent under: only devices whose switch is on receive it. */
export type AlertColumn = "approval_alerts" | "daybook_alerts";

export interface AdminPushInput {
  /** The member whose action created the notification; never notified on their own device. */
  actingUserId: string;
  /** The per-device switch that must be on for a device to receive this notification. */
  alertColumn: AlertColumn;
  /** The label in server logs and failure messages, e.g. `Approval` or `Day book`. */
  label: string;
  /** Serialised as the push payload. It must already be free of financial and particular data. */
  payload: object;
}

interface SubscriptionRow {
  auth: string;
  endpoint: string;
  id: string;
  p256dh: string;
}

function isGone(statusCode: unknown): boolean {
  return statusCode === 404 || statusCode === 410;
}

async function activeAdminIds(actingUserId: string): Promise<string[]> {
  const { data, error } = await supabaseAdmin
    .from("memberships")
    .select("user_id")
    .eq("role", "admin")
    .eq("status", "active")
    .neq("user_id", actingUserId);
  if (error) throw error;
  return (data ?? []).map((admin) => admin.user_id);
}

async function adminSubscriptions(
  userIds: string[],
  alertColumn: AlertColumn
): Promise<SubscriptionRow[]> {
  const { data, error } = await supabaseAdmin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .in("user_id", userIds)
    .eq(alertColumn, true);
  if (error) throw error;
  return data ?? [];
}

async function removeGoneSubscriptions(ids: string[], label: string): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabaseAdmin.from("push_subscriptions").delete().in("id", ids);
  if (error) console.error(`${label} push cleanup failed`);
}

/** The endpoints that must be forgotten, logging every other delivery failure by status only. */
function goneSubscriptionIds(
  results: PromiseSettledResult<unknown>[],
  subscriptions: SubscriptionRow[],
  label: string
): string[] {
  const ids: string[] = [];
  for (const [index, result] of results.entries()) {
    if (result.status === "fulfilled") continue;
    const statusCode = (result.reason as { statusCode?: unknown } | null)?.statusCode;
    if (isGone(statusCode)) ids.push(subscriptions[index].id);
    else
      console.error(
        `${label} push failed`,
        typeof statusCode === "number" ? statusCode : "unknown"
      );
  }
  return ids;
}

/**
 * Sends one payload to every active administrator's subscribed devices, except the acting member.
 * Roles are read at send time, so a demoted administrator stops receiving at once. It never throws:
 * a failure is logged and the caller's response is unaffected. A subscription whose push service
 * answers 404 or 410 is removed.
 */
export async function pushToAdminDevices(input: AdminPushInput): Promise<void> {
  const publicKey = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = env.VAPID_PRIVATE_KEY;
  const subject = env.VAPID_SUBJECT;
  if (!(publicKey && privateKey && subject)) return;

  try {
    const adminIds = await activeAdminIds(input.actingUserId);
    if (adminIds.length === 0) return;

    const subscriptions = await adminSubscriptions(adminIds, input.alertColumn);
    if (subscriptions.length === 0) return;

    setVapidDetails(subject, publicKey, privateKey);
    const payload = JSON.stringify(input.payload);
    const results = await Promise.allSettled(
      subscriptions.map((subscription) =>
        sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { auth: subscription.auth, p256dh: subscription.p256dh },
          },
          payload,
          { TTL: 86_400, urgency: "high" }
        )
      )
    );

    await removeGoneSubscriptions(
      goneSubscriptionIds(results, subscriptions, input.label),
      input.label
    );
  } catch (error) {
    console.error(`${input.label} push failed`, error instanceof Error ? error.message : "unknown");
  }
}
