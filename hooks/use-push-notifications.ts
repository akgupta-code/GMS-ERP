"use client";

import { useCallback, useEffect, useState } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import {
  deletePushSubscription,
  fetchPushAlerts,
  savePushSubscription,
  updatePushAlerts,
} from "@/fetchers/push-subscriptions";
import { ApiError } from "@/lib/api-utils";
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
import type { PushAlerts } from "@/types/push-subscription";

const ENABLE_FAILED = "Notifications could not be turned on. Try again.";
const DISABLE_FAILED = "Notifications could not be turned off. Try again.";

type AlertKey = keyof PushAlerts;

/** This browser's subscription and the server row that holds its switches. */
interface PushDevice {
  /** `null` when the endpoint has no row for the signed-in administrator, or it could not be read. */
  alerts: PushAlerts | null;
  endpoint: string | null;
  state: PushPermissionState;
}

function deviceWithout(state: PushPermissionState): PushDevice {
  return { alerts: null, endpoint: null, state };
}

function subscriptionPayload(subscription: PushSubscription) {
  const json = subscription.toJSON();
  const { auth, p256dh } = json.keys ?? {};
  if (!(json.endpoint && auth && p256dh)) {
    throw new Error("The push subscription is incomplete.");
  }
  return { endpoint: json.endpoint, keys: { auth, p256dh } };
}

const OFF_ALERTS: PushAlerts = { approvalAlerts: false, daybookAlerts: false };

/** The switch values a new subscription saves: the one switched on, the other off. */
function alertsFor(key: AlertKey): PushAlerts {
  return { approvalAlerts: key === "approvalAlerts", daybookAlerts: key === "daybookAlerts" };
}

/** The server answers 404 for a switch write when this device has no row. */
function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

/** Whether the switch other than `key` is on, so turning `key` off keeps the browser subscribed. */
function otherSwitchOn(key: AlertKey, stored: PushAlerts | null): boolean {
  if (stored === null) return false;
  return key === "approvalAlerts" ? stored.daybookAlerts : stored.approvalAlerts;
}

/**
 * Reads this device's current state, refreshing the server copy of a live subscription. The refresh
 * sends no switch, so the stored switches are kept.
 */
async function readPushDevice(userId: string): Promise<PushDevice> {
  if (!isPushConfigured()) return deviceWithout("off");
  if (isIosBrowser() && !isStandalone()) return deviceWithout("needs-install");
  if (!isPushSupported()) return deviceWithout("unsupported");
  const registration = await registerPushServiceWorker();
  if (!registration) return deviceWithout("unsupported");
  if (Notification.permission === "denied") return deviceWithout("denied");
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return deviceWithout("off");
  const { endpoint } = subscription;
  try {
    await savePushSubscription(userId, subscriptionPayload(subscription));
  } catch {
    // A failed refresh leaves the existing subscription in place.
  }
  const alerts = await fetchPushAlerts(userId, endpoint).catch(() => null);
  return { alerts, endpoint, state: "on" };
}

/**
 * This device's notification switches. Approval requests and day book alerts are independent: each
 * device stores one flag per switch. `enabled` and `toggle` keep the approval switch's names.
 * A switch can only be on while the browser is subscribed (`state === "on"`).
 */
export function usePushNotifications() {
  const userId = useSessionUserId();
  const [device, setDevice] = useState<PushDevice>(() => deviceWithout("off"));
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const { alerts, endpoint, state } = device;
  const approvalEnabled = state === "on" && alerts?.approvalAlerts === true;
  const daybookEnabled = state === "on" && alerts?.daybookAlerts === true;

  useEffect(() => {
    let cancelled = false;
    readPushDevice(userId)
      .then((next) => {
        if (!cancelled) setDevice(next);
      })
      .catch(() => {
        if (!cancelled) setDevice(deviceWithout("off"));
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  /**
   * Asks for permission in the tap, subscribes with the VAPID key and saves the endpoint with the
   * given switches. Returns `false` when permission was not granted.
   */
  const subscribe = useCallback(
    async (next: PushAlerts): Promise<boolean> => {
      let subscription: PushSubscription | null = null;
      try {
        const key = vapidPublicKey();
        if (!key) throw new Error("Missing VAPID public key.");
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setDevice(deviceWithout(permission === "denied" ? "denied" : "off"));
          if (permission === "default") setError("Notifications were not allowed. Try again.");
          return false;
        }
        const registration = await registerPushServiceWorker();
        if (!registration) throw new Error("The service worker is unavailable.");
        subscription = await registration.pushManager.subscribe({
          applicationServerKey: urlBase64ToUint8Array(key),
          userVisibleOnly: true,
        });
        await savePushSubscription(userId, { ...subscriptionPayload(subscription), ...next });
        setDevice({ alerts: next, endpoint: subscription.endpoint, state: "on" });
        return true;
      } catch {
        setDevice(deviceWithout("off"));
        setError(ENABLE_FAILED);
        if (subscription) await subscription.unsubscribe().catch(() => undefined);
        return false;
      }
    },
    [userId]
  );

  /** Unsubscribes the browser first (the local step that stops delivery), then deletes the row. */
  const unsubscribe = useCallback(async (): Promise<void> => {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) {
      setDevice(deviceWithout("off"));
      return;
    }
    const { endpoint: removed } = subscription;
    await subscription.unsubscribe();
    setDevice(deviceWithout("off"));
    await deletePushSubscription(userId, removed).catch(() => undefined);
  }, [userId]);

  const switchOn = useCallback(
    async (key: AlertKey) => {
      if (state !== "on" || endpoint === null) {
        // Not subscribed yet: subscribe with only this switch on.
        await subscribe(alertsFor(key));
        return;
      }
      try {
        const saved = await updatePushAlerts(userId, endpoint, { [key]: true });
        setDevice((latest) => ({ ...latest, alerts: saved }));
      } catch (cause) {
        if (!isNotFound(cause)) throw cause;
        // The browser is subscribed but its row is gone: save the row again with this switch on.
        await subscribe({ ...(alerts ?? OFF_ALERTS), [key]: true });
      }
    },
    [alerts, endpoint, state, subscribe, userId]
  );

  const switchOff = useCallback(
    async (key: AlertKey) => {
      if (state !== "on" || endpoint === null) return;
      const stored = await fetchPushAlerts(userId, endpoint);
      if (otherSwitchOn(key, stored)) {
        const saved = await updatePushAlerts(userId, endpoint, { [key]: false });
        setDevice((latest) => ({ ...latest, alerts: saved }));
        return;
      }
      // The last switch is off: the browser stops receiving and the row goes.
      await unsubscribe();
    },
    [endpoint, state, unsubscribe, userId]
  );

  const setSwitch = useCallback(
    async (key: AlertKey, next: boolean) => {
      setError("");
      setPending(true);
      try {
        if (next) await switchOn(key);
        else await switchOff(key);
      } catch {
        setError(next ? ENABLE_FAILED : DISABLE_FAILED);
      } finally {
        setPending(false);
      }
    },
    [switchOff, switchOn]
  );

  const toggleApproval = useCallback(
    (next: boolean) => {
      setSwitch("approvalAlerts", next).catch(() => undefined);
    },
    [setSwitch]
  );

  const toggleDaybook = useCallback(
    (next: boolean) => {
      setSwitch("daybookAlerts", next).catch(() => undefined);
    },
    [setSwitch]
  );

  return {
    approvalEnabled,
    daybookEnabled,
    enabled: approvalEnabled,
    error,
    pending,
    ready,
    state,
    toggle: toggleApproval,
    toggleApproval,
    toggleDaybook,
  };
}
