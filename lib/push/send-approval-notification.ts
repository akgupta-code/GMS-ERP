import "server-only";
import { pushToAdminDevices } from "@/lib/push/push-delivery";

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

/**
 * Notify every active administrator's subscribed device about one approval request. Runs after the
 * API response (`after`); it never throws, and the caller's response is unaffected by a failed push.
 */
export async function sendApprovalNotification(input: ApprovalNotificationInput): Promise<void> {
  await pushToAdminDevices({
    actingUserId: input.actingUserId,
    alertColumn: "approval_alerts",
    label: "Approval",
    payload: buildApprovalNotification(input),
  });
}
