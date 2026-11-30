"use client";

import { useCallback, useEffect, useState } from "react";
import {
  deletePushSubscription,
  type PushSubscriptionPayload,
  savePushSubscription,
} from "@/fetchers/push-subscriptions";
import {
  isIosBrowser,
  isPushConfigured,
  isPushSupported,
  isStandalone,
  type PushPermissionState,
  registerPushServiceWorker,
  urlBase64ToUint8Array,
  vapidPublicKey,
} from "@/lib/push/client";

const ENABLE_FAILED = "Notifications could not be turned on. Try again.";
const DISABLE_FAILED = "Notifications could not be turned off. Try again.";

function subscriptionPayload(subscription: PushSubscription): PushSubscriptionPayload {
  const json = subscription.toJSON();
  const { auth, p256dh } = json.keys ?? {};
  if (!(json.endpoint && auth && p256dh)) {
    throw new Error("The push subscription is incomplete.");
  }
  return { endpoint: json.endpoint, keys: { auth, p256dh } };
}

/** Reads this device's current state, refreshing the server copy of a live subscription. */
async function readPushState(): Promise<PushPermissionState> {
  if (!isPushConfigured()) return "off";
  if (isIosBrowser() && !isStandalone()) return "needs-install";
  if (!isPushSupported()) return "unsupported";
  const registration = await registerPushServiceWorker();
  if (!registration) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return "off";
  // Refreshing the server copy keeps a renamed browser or cleared table consistent.
  try {
    await savePushSubscription(subscriptionPayload(subscription));
  } catch {
    // A failed refresh leaves the existing subscription in place.
  }
  return "on";
}

/**
 * This device's approval-notification switch. Enabling asks for permission in the tap, subscribes
 * with the VAPID key and stores the endpoint on the server; disabling unsubscribes and removes it.
 */
export function usePushNotifications() {
  const [state, setState] = useState<PushPermissionState>("off");
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const enabled = state === "on";

  useEffect(() => {
    let cancelled = false;
    readPushState()
      .then((next) => {
        if (!cancelled) setState(next);
      })
      .catch(() => {
        if (!cancelled) setState("off");
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const enable = useCallback(async () => {
    setError("");
    setPending(true);
    let subscription: PushSubscription | null = null;
    try {
      const key = vapidPublicKey();
      if (!key) throw new Error("Missing VAPID public key.");
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        if (permission === "default") setError("Notifications were not allowed. Try again.");
        return;
      }
      const registration = await registerPushServiceWorker();
      if (!registration) throw new Error("The service worker is unavailable.");
      subscription = await registration.pushManager.subscribe({
        applicationServerKey: urlBase64ToUint8Array(key),
        userVisibleOnly: true,
      });
      await savePushSubscription(subscriptionPayload(subscription));
      setState("on");
    } catch {
      setState("off");
      setError(ENABLE_FAILED);
      if (subscription) await subscription.unsubscribe().catch(() => undefined);
    } finally {
      setPending(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setError("");
    setPending(true);
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        const { endpoint } = subscription;
        await subscription.unsubscribe();
        setState("off");
        await deletePushSubscription(endpoint).catch(() => undefined);
      } else {
        setState("off");
      }
    } catch {
      setError(DISABLE_FAILED);
    } finally {
      setPending(false);
    }
  }, []);

  const toggle = useCallback(
    (next: boolean) => {
      const action = next ? enable : disable;
      action().catch(() => undefined);
    },
    [disable, enable]
  );

  return { enabled, error, pending, ready, state, toggle };
}
