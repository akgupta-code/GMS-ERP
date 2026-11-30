import { fetchClient } from "@/lib/api-utils";

export interface PushSubscriptionPayload {
  endpoint: string;
  keys: {
    auth: string;
    p256dh: string;
  };
}

/** Stores this browser's endpoint for the signed-in administrator. */
export function savePushSubscription(subscription: PushSubscriptionPayload): Promise<void> {
  return fetchClient("/api/push-subscriptions", {
    body: JSON.stringify(subscription),
    method: "POST",
  });
}

/** Removes one endpoint for the signed-in administrator. */
export function deletePushSubscription(endpoint: string): Promise<void> {
  return fetchClient("/api/push-subscriptions", {
    body: JSON.stringify({ endpoint }),
    method: "DELETE",
  });
}
