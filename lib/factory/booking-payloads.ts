import type { FactoryDraft } from "@/lib/factory/factory-operations";
import { draftText } from "@/lib/factory/write-payloads";
import type { SaleBookingDraftInput } from "@/lib/validations/sale-booking-input";
import type { FactoryWriteIds } from "@/types/factory-edit-record";

/** The lot uuid the form read supplied for a code; a code it does not carry no longer exists. */
export function lotUuidOf(ids: FactoryWriteIds | undefined, lotCode: string): string {
  const target = ids?.lots?.find((entry) => entry.code === lotCode);
  if (!target) throw new Error("This lot no longer exists. Reload and try again.");
  return target.id;
}

/** The slab uuid the form read supplied for a code; a code it does not carry no longer exists. */
export function slabUuidOf(ids: FactoryWriteIds | undefined, slabCode: string): string {
  const target = ids?.slabs?.find((entry) => entry.code === slabCode);
  if (!target) throw new Error("This slab no longer exists. Reload and try again.");
  return target.id;
}

/** The booking uuid a command addresses; the booking read the row opened from supplied it. */
export function bookingUuidOf(recordId: string | undefined): string {
  if (!recordId) throw new Error("This booking no longer exists. Reload and try again.");
  return recordId;
}

/** A blank measurement is sent as `null`, so the database reports the missing value. */
function dimensionInput(value: string): string | null {
  return value.trim() === "" ? null : value;
}

/** A blank agreed rate is sent as `null`: the lot is unpriced. */
function rateInput(rate: string): string | null {
  return rate.trim() === "" ? null : rate;
}

/**
 * The API draft for a booking create, edit or proposal. Only the stored inputs travel, keyed by the server's ids.
 */
export function bookingDraftPayload(
  draft: FactoryDraft,
  ids: FactoryWriteIds | undefined
): SaleBookingDraftInput {
  const selected = new Set(draft.selectedIds);
  return {
    bookedOn: draftText(draft.values, "booked"),
    customerId: draft.customerId ?? null,
    lines: draft.lines
      .filter((line) => selected.has(line.id))
      .map((line) => ({
        actualHeight: dimensionInput(draftText(line.values, "actualHeight")),
        actualLength: dimensionInput(draftText(line.values, "actualLength")),
        billedHeight: dimensionInput(draftText(line.values, "billedHeight")),
        billedLength: dimensionInput(draftText(line.values, "billedLength")),
        lotId: lotUuidOf(ids, draftText(line.values, "lot")),
        slabId: slabUuidOf(ids, line.id),
      })),
    lotIds: (draft.lotIds ?? []).map((lotCode) => lotUuidOf(ids, lotCode)),
    lotPrices: Object.fromEntries(
      Object.entries(draft.lotPrices ?? {}).map(([lotCode, rate]) => [
        lotUuidOf(ids, lotCode),
        rateInput(rate),
      ])
    ),
    measurementUnit: draft.values.measurementUnit === "cm" ? "cm" : "in",
    notes: draftText(draft.values, "notes"),
    selectedSlabIds: draft.selectedIds.map((slabCode) => slabUuidOf(ids, slabCode)),
  };
}
