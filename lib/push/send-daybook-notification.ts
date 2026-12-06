import "server-only";
import {
  DAYBOOK_NOTIFICATION_KIND,
  DAYBOOK_NOTIFICATION_TITLE,
  DAYBOOK_PATH,
} from "@/constants/daybook";
import { pushToAdminDevices } from "@/lib/push/push-delivery";

export interface DaybookNotificationInput {
  /** The member who saved the entry; never notified on their own device. */
  actingUserId: string;
  authorName: string;
  entryCode: string;
  entryId: string;
  typeLabel: string;
}

export interface DaybookNotificationPayload {
  body: string;
  kind: typeof DAYBOOK_NOTIFICATION_KIND;
  tag: string;
  title: string;
  url: string;
}

/**
 * The day book alert for a new entry. It names the type, the author and the reference code only:
 * no particulars, description, note, amount or photo travels in a push.
 */
export function buildDaybookNotification(
  input: Omit<DaybookNotificationInput, "actingUserId">
): DaybookNotificationPayload {
  return {
    body: `${input.entryCode} · ${input.typeLabel} · ${input.authorName}`,
    kind: DAYBOOK_NOTIFICATION_KIND,
    tag: `daybook:${input.entryCode}`,
    title: DAYBOOK_NOTIFICATION_TITLE,
    url: `${DAYBOOK_PATH}?entry=${encodeURIComponent(input.entryCode)}`,
  };
}

/**
 * Notify every active administrator whose device has day book alerts on, except the author. Runs
 * after the API response (`after`) and never throws.
 */
export async function sendDaybookNotification(input: DaybookNotificationInput): Promise<void> {
  await pushToAdminDevices({
    actingUserId: input.actingUserId,
    alertColumn: "daybook_alerts",
    label: "Day book",
    payload: buildDaybookNotification(input),
  });
}
