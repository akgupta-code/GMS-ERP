"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { toast } from "@/components/ui/toast";
import { DAYBOOK_NOTIFICATION_KIND, DAYBOOK_PATH } from "@/constants/daybook";
import { isPushConfigured, registerPushServiceWorker } from "@/lib/push/client";
import { daybookKeys } from "@/queries/daybook/keys";
import { saleBookingsKeys } from "@/queries/sale-bookings/keys";
import { stageCountKeys } from "@/queries/stage-counts/keys";

interface PushNotificationPayload {
  body: string;
  /** Set only by a day book alert; approval payloads carry none. */
  kind: string | undefined;
  tag: string;
  title: string;
  url: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parsePayload(value: unknown): PushNotificationPayload | null {
  if (!isRecord(value)) return null;
  const { body, kind, tag, title, url } = value;
  if (
    typeof body !== "string" ||
    typeof tag !== "string" ||
    typeof title !== "string" ||
    typeof url !== "string"
  ) {
    return null;
  }
  const fallbackUrl = kind === DAYBOOK_NOTIFICATION_KIND ? DAYBOOK_PATH : "/bookings";
  const safeUrl = url.startsWith("/") && !url.startsWith("//") ? url : fallbackUrl;
  return {
    body,
    kind: typeof kind === "string" ? kind : undefined,
    tag,
    title,
    url: safeUrl,
  };
}

/**
 * The service worker posts every push payload here so the open lists and badge counts always
 * refresh. Only the focused window also shows the app's own toast; every other window leaves the
 * system notification to do the alerting.
 */
export function ApprovalNotificationListener() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const userId = useSessionUserId();

  useEffect(() => {
    if (!(isPushConfigured() && "serviceWorker" in navigator)) return;
    registerPushServiceWorker().catch(() => undefined);
    const handleMessage = (event: MessageEvent) => {
      if (!isRecord(event.data) || event.data.type !== "approval-notification") return;
      const payload = parsePayload(event.data.payload);
      if (!payload) return;
      if (payload.kind === DAYBOOK_NOTIFICATION_KIND) {
        for (const queryKey of [
          daybookKeys.feed(userId),
          daybookKeys.history(userId),
          daybookKeys.historyTotal(userId),
          daybookKeys.details(userId),
          daybookKeys.attentionCounts(userId),
          daybookKeys.filterOptions(userId),
          stageCountKeys.current(userId),
        ]) {
          queryClient.invalidateQueries({ queryKey }).catch(() => undefined);
        }
      } else {
        queryClient.invalidateQueries({ queryKey: saleBookingsKeys.all }).catch(() => undefined);
        queryClient
          .invalidateQueries({ queryKey: stageCountKeys.current(userId) })
          .catch(() => undefined);
      }
      if (!document.hasFocus()) return;
      const id = `approval-notification-${payload.url}`;
      toast.add({
        actionProps: {
          children: "View",
          onClick: () => {
            toast.close(id);
            router.push(payload.url);
          },
        },
        description: payload.body,
        id,
        title: payload.title,
        type: "info",
      });
    };
    navigator.serviceWorker.addEventListener("message", handleMessage);
    return () => navigator.serviceWorker.removeEventListener("message", handleMessage);
  }, [queryClient, router, userId]);

  return null;
}
