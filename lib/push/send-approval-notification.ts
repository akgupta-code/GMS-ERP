import "server-only";
import { sendNotification, setVapidDetails } from "web-push";
import { env } from "@/env";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type ApprovalNotificationKind = "booking-change" | "dispatch-request";

export interface ApprovalNotificationInput {
  /** The member whose action created the approval request; never notified on their own device. */
  actingUserId: string;
  bookingNumber: number;
  kind: ApprovalNotificationKind;
}

export interface ApprovalNotificationPayload {
  body: string;
  tag: string;
  title: string;
  url: string;
}

const APPROVAL_TITLE = "Approval needed";

/**
 * The notification a pending booking change or dispatch request sends. The booking code is enough
 * to recognise the record; no customer, rate or amount travels in a push payload.
 */
export function buildApprovalNotification(
  input: Pick<ApprovalNotificationInput, "bookingNumber" | "kind">
): ApprovalNotificationPayload {
  const bookingCode = `BKG-${input.bookingNumber}`;
  return {
    body:
      input.kind === "dispatch-request"
        ? `${bookingCode} · Dispatch requested`
        : `${bookingCode} · Booking changes submitted`,
    tag: `${bookingCode}:${input.kind}`,
    title: APPROVAL_TITLE,
    // No booking detail route reads a URL entry, so the list is the deepest working link.
    url: "/bookings",
  };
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

async function adminSubscriptions(userIds: string[]): Promise<SubscriptionRow[]> {
  const { data, error } = await supabaseAdmin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .in("user_id", userIds);
  if (error) throw error;
  return data ?? [];
}

async function removeGoneSubscriptions(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabaseAdmin.from("push_subscriptions").delete().in("id", ids);
  if (error) console.error("Approval push cleanup failed");
}

/** The endpoints that must be forgotten, logging every other delivery failure by status only. */
function goneSubscriptionIds(
  results: PromiseSettledResult<unknown>[],
  subscriptions: SubscriptionRow[]
): string[] {
  const ids: string[] = [];
  for (const [index, result] of results.entries()) {
    if (result.status === "fulfilled") continue;
    const statusCode = (result.reason as { statusCode?: unknown } | null)?.statusCode;
    if (isGone(statusCode)) ids.push(subscriptions[index].id);
    else
      console.error(
        "Approval push failed",
        typeof statusCode === "number" ? statusCode : "unknown"
      );
  }
  return ids;
}

/**
 * Notify every active administrator's subscribed device about one approval request. Runs after the
 * API response (`after`); it never throws, and the caller's response is unaffected by a failed
 * push. A subscription whose push service answers 404 or 410 is removed.
 */
export async function sendApprovalNotification(input: ApprovalNotificationInput): Promise<void> {
  const publicKey = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = env.VAPID_PRIVATE_KEY;
  const subject = env.VAPID_SUBJECT;
  if (!(publicKey && privateKey && subject)) return;

  try {
    const adminIds = await activeAdminIds(input.actingUserId);
    if (adminIds.length === 0) return;

    const subscriptions = await adminSubscriptions(adminIds);
    if (subscriptions.length === 0) return;

    setVapidDetails(subject, publicKey, privateKey);
    const payload = JSON.stringify(buildApprovalNotification(input));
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

    await removeGoneSubscriptions(goneSubscriptionIds(results, subscriptions));
  } catch (error) {
    console.error("Approval push failed", error instanceof Error ? error.message : "unknown");
  }
}
