import { env } from "@/env";
import { deletePushSubscription } from "@/fetchers/push-subscriptions";

export type PushPermissionState = "unsupported" | "needs-install" | "denied" | "off" | "on";

export function isPushConfigured(): boolean {
  return Boolean(env.NEXT_PUBLIC_VAPID_PUBLIC_KEY);
}

const IOS_USER_AGENT_PATTERN = /iPad|iPhone|iPod/;

export function vapidPublicKey(): string | null {
  return env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null;
}

/** iOS only exposes Web Push inside an installed home-screen app (iOS 16.4+). */
export function isIosBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return IOS_USER_AGENT_PATTERN.test(navigator.userAgent);
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia("(display-mode: standalone)").matches;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const output = new Uint8Array(rawData.length);
  for (let index = 0; index < rawData.length; index += 1) {
    output[index] = rawData.charCodeAt(index);
  }
  return output;
}

/** Registers the push-only worker; an unavailable worker leaves push simply off. */
export async function registerPushServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  try {
    return await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
  } catch {
    return null;
  }
}

/**
 * Best-effort removal before sign-out: a shared device must stop receiving an administrator's
 * approval notifications. The local unsubscribe runs first, because it is what actually stops
 * delivery; the server row is then deleted with a short timeout. Every failure is swallowed and
 * sign-out continues, and a leftover row is harmless because its next push answers 410. Without the
 * signed-in user id the server request cannot be made, so only the local unsubscribe runs.
 */
export async function unsubscribePushDevice(userId: string | null): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;
    const { endpoint } = subscription;
    try {
      await subscription.unsubscribe();
    } catch {
      // Removing the server row still stops delivery, so continue.
    }
    if (userId === null) return;
    await Promise.race([
      deletePushSubscription(userId, endpoint).catch(() => undefined),
      new Promise<void>((resolve) => {
        setTimeout(resolve, 2500);
      }),
    ]);
  } catch {
    // Sign-out must never depend on notification cleanup.
  }
}
