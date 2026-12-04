import { fetchClient } from "@/lib/api-utils";
import type { PushAlerts } from "@/types/push-subscription";

export interface PushSubscriptionPayload {
  /** Sent only when the switch is being set; an omitted switch keeps its stored value. */
  approvalAlerts?: boolean;
  daybookAlerts?: boolean;
  endpoint: string;
  keys: {
    auth: string;
    p256dh: string;
  };
}

function userHeaders(userId: string): HeadersInit {
  return { "X-Expected-User-Id": userId };
}

/** Stores this browser's endpoint for the signed-in administrator. */
export function savePushSubscription(
  userId: string,
  subscription: PushSubscriptionPayload
): Promise<void> {
  return fetchClient("/api/push-subscriptions", {
    body: JSON.stringify(subscription),
    headers: userHeaders(userId),
    method: "POST",
  });
}

/** Removes one endpoint for the signed-in administrator. */
export function deletePushSubscription(userId: string, endpoint: string): Promise<void> {
  return fetchClient("/api/push-subscriptions", {
    body: JSON.stringify({ endpoint }),
    headers: userHeaders(userId),
    method: "DELETE",
  });
}

/** This device's switches, or `null` when the endpoint has no row for the signed-in administrator. */
export function fetchPushAlerts(
  userId: string,
  endpoint: string,
  signal?: AbortSignal
): Promise<PushAlerts | null> {
  const params = new URLSearchParams({ endpoint });
  return fetchClient(`/api/push-subscriptions?${params}`, {
    cache: "no-store",
    headers: userHeaders(userId),
    signal,
  });
}

/** Sets one or both of this device's switches. */
export function updatePushAlerts(
  userId: string,
  endpoint: string,
  alerts: Partial<PushAlerts>
): Promise<PushAlerts> {
  return fetchClient("/api/push-subscriptions", {
    body: JSON.stringify({ endpoint, ...alerts }),
    cache: "no-store",
    headers: userHeaders(userId),
    method: "PATCH",
  });
}
