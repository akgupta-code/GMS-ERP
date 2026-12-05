import { BOOKINGS_PATH } from "@/constants/erp-navigation";
import { ApiError } from "@/lib/api-utils";
import { isActiveBooking } from "@/lib/sales/booking-stock";
import type { AccessRole } from "@/lib/shell/access";
import type { FormDraftEntry } from "@/lib/validations/form-drafts";
import type { WorkspaceReturn } from "@/lib/workspace-return";
import type { SaleBookingFormContext, SaleBookingFormContextParams } from "@/types/sale-bookings";
import { getFormRoutePath } from "@/utils/form-route";

export interface BookingEditor {
  /** The booking an edit or a dispatch works on, `BKG-n`; absent for a create. */
  bookingId?: string;
  customerId?: string;
  dispatch?: boolean;
  lotId?: string;
  /** The recovered draft's lots, so the context still names them. */
  lotIds?: string[];
  recoveryId?: string;
  /** The page the entry that opened this form came from; save, cancel and back return there. */
  returnTo?: WorkspaceReturn;
  revision?: number;
}

export const BOOKING_CODE = /^#?BKG-(\d+)$/;
export const LOT_CODE = /^#?LOT-(\d+)$/;
export const LOT_PREFIX = "LOT-";

export const INACTIVE_BOOKING =
  "The original booking is no longer active. Your draft has been kept.";

export function bookingNumber(code: string | undefined): number | null {
  const match = code?.match(BOOKING_CODE);
  if (!match) return null;
  const number = Number(match[1]);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

export function bookingCode(number: number): string {
  return `BKG-${number}`;
}

export function lotNumbers(codes: readonly string[]): number[] {
  const numbers: number[] = [];
  for (const code of codes) {
    const match = code.match(LOT_CODE);
    const number = match ? Number(match[1]) : 0;
    if (Number.isSafeInteger(number) && number > 0) numbers.push(number);
  }
  return numbers;
}

export type FormContextLoader = (
  params: SaleBookingFormContextParams
) => Promise<SaleBookingFormContext>;

/**
 * Why a saved booking draft cannot resume here, or null when it can: `formDraftResumeError`'s
 * booking branch, over the booking form's own read instead of the provider's booking list.
 */
export async function bookingDraftResumeError(
  entry: FormDraftEntry,
  load: FormContextLoader
): Promise<string | null> {
  if (!entry.sourceId) {
    return entry.section === "dispatches" ? "The original booking is missing." : null;
  }
  const number = bookingNumber(entry.sourceId);
  if (number === null) return INACTIVE_BOOKING;
  let context: SaleBookingFormContext;
  try {
    context = await load({
      bookingNumber: number,
      lotNumbers: lotNumbers(entry.draft.lotIds ?? []),
    });
  } catch (error) {
    // A booking deleted since the draft was saved reads as one that is no longer active.
    if (error instanceof ApiError && error.status === 404) return INACTIVE_BOOKING;
    throw error;
  }
  const { booking } = context;
  if (!(booking && isActiveBooking(booking))) return INACTIVE_BOOKING;
  if (booking.pendingChange) {
    return "This booking is awaiting approval. Resume this draft after the change is reviewed.";
  }
  if (booking.pendingDispatch) {
    return "This booking is awaiting a dispatch decision. Resume this draft after the request is resolved.";
  }
  if (booking.revision !== entry.baseRevision) {
    return "This booking changed after the draft was started. Your draft has been kept to avoid overwriting newer work.";
  }
  return null;
}

/**
 * The editor a saved draft reopens, or null when the draft belongs to another role or section.
 */
export function draftEditor(draft: FormDraftEntry, role: AccessRole): BookingEditor | null {
  if ((draft.section !== "bookings" && draft.section !== "dispatches") || draft.role !== role) {
    return null;
  }
  return {
    bookingId: draft.sourceId,
    dispatch: draft.section === "dispatches",
    lotIds: draft.draft.lotIds ?? [],
    recoveryId: draft.id,
    revision: draft.baseRevision,
  };
}

/**
 * The route that resumes a saved booking draft: a create, a booking's edit, or a booking's dispatch.
 * `from` keeps the page the draft returns to.
 */
export function bookingDraftRoute(entry: FormDraftEntry, from?: string): string {
  const { id: draft, sourceId } = entry;
  if (sourceId === undefined) return getFormRoutePath(BOOKINGS_PATH, { draft, from, mode: "new" });
  const mode = entry.section === "dispatches" ? "dispatch" : "edit";
  return getFormRoutePath(BOOKINGS_PATH, { draft, from, id: sourceId, mode });
}
