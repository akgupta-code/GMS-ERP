import { format } from "date-fns";
import { CENTIMETRES_PER_INCH } from "@/constants/measurements";
import type { FactoryRecord, RecordStatus } from "@/lib/factory/data";
import type { FactoryDraft, FactoryLine, FactoryRecords } from "@/lib/factory/factory-operations";
import { exactAreaSqFt, slabDimensionInches } from "@/lib/factory/slab-dimensions";
import { isActiveBooking, type ReservedSlabIds, slabReservedBy } from "@/lib/sales/booking-stock";
import {
  bookingActualDimensionSchema,
  bookingBilledMeasurementsSchema,
  bookingDateSchema,
  bookingLotSelectionSchema,
  bookingMeasurementRowsSchema,
  bookingOptionalPriceSchema,
  bookingReferenceSchema,
  bookingRequiredPriceSchema,
  bookingRestoredBilledMeasurementsSchema,
  bookingSlabSelectionSchema,
} from "@/lib/validations/sale-booking";
import type { FactoryFormContext } from "@/types/factory-form-context";
import type { BookingUnit, SaleBooking } from "@/types/sale-booking";
import type { BookingLotSlabs } from "@/types/sale-bookings";
import { roundExact } from "@/utils/exact-decimal";
import { getSaleAllowance } from "@/utils/sale-allowance";

/** No reservation flags, for the reads that carry whole booking rows instead of a flag set. */
const NO_RESERVATIONS: ReservedSlabIds = new Set();

/**
 * A booking line whose values may lack a key. `FactoryLine["values"]` types every key as present,
 * but historical booking drafts omit the billed dimensions, so the read paths here must allow that.
 */
type BookingLineValues = Record<string, string | undefined>;

/**
 * An active booking is editable until a change or a dispatch waits for review; the reviewer decides
 * that request first.
 */
export function canEditBooking(
  booking: Pick<SaleBooking, "pendingChange" | "pendingDispatch" | "status">
): boolean {
  return isActiveBooking(booking) && !(booking.pendingChange || booking.pendingDispatch);
}

/**
 * A booking line's area in sq. ft. = length (in) × height (in) ÷ 144, rounded to 2 places by
 * SQL's `round(numeric, 2)` — exact decimal arithmetic, so a 13.875 sq ft line is 13.88 (a
 * float `toFixed` would give 13.87). Zero unless both dimensions are usable decimals.
 */
export function bookingArea(values: BookingLineValues, kind: "actual" | "billed"): number {
  const exact = exactAreaSqFt(values[`${kind}Length`], values[`${kind}Height`]);
  const area = exact ? roundExact(exact, 2) : 0;
  return Number.isFinite(area) && area > 0 ? area : 0;
}

export function displayBookingDimension(value: string | undefined, unit: BookingUnit): string {
  if (!value?.trim()) return "";
  return String(Number((Number(value) * (unit === "cm" ? CENTIMETRES_PER_INCH : 1)).toFixed(4)));
}

export function storeBookingDimension(value: string, unit: BookingUnit): string {
  return value.trim() ? String(Number(value) / (unit === "cm" ? CENTIMETRES_PER_INCH : 1)) : "";
}

/**
 * The lots the form may offer or accept: each with a member that is still in its lot and free of
 * another active booking's reservation. A form that reads one lot at a time passes the flag set its
 * read carries; a caller holding whole booking rows leaves it out.
 */
export function availableBookingLots(
  records: FactoryRecords,
  reserved: ReservedSlabIds = NO_RESERVATIONS
) {
  return records.lots.filter((lot) =>
    records.slabs.some(
      (slab) =>
        lot.operation?.selectedIds.includes(slab.id) &&
        slab.status === "In lot" &&
        !slabReservedBy(records, slab.id, undefined, reserved)
    )
  );
}

export function bookingSlabs(
  draft: FactoryDraft,
  records: FactoryRecords,
  reserved: ReservedSlabIds = NO_RESERVATIONS
) {
  const slabs = new Map(records.slabs.map((slab) => [slab.id, slab]));
  return (draft.lotIds ?? []).flatMap((id) =>
    [...(records.lots.find((lot) => lot.id === id)?.operation?.selectedIds ?? [])]
      .reverse()
      .flatMap((slabId) => {
        const slab = slabs.get(slabId);
        return slab &&
          slab.status === "In lot" &&
          !slabReservedBy(records, slab.id, undefined, reserved)
          ? [slab]
          : [];
      })
  );
}

export function withBookingLots(
  draft: FactoryDraft,
  lotIds: string[],
  records: FactoryRecords,
  reserved: ReservedSlabIds = NO_RESERVATIONS
): FactoryDraft {
  const next = { ...draft, lotIds };
  const lines = new Map(draft.lines.map((line) => [line.id, line]));
  const slabs = bookingSlabs(next, records, reserved);
  return {
    ...next,
    lines: slabs.map(
      (slab): FactoryLine =>
        lines.get(slab.id) ?? {
          id: slab.id,
          values: {
            actualHeight: String(slabDimensionInches(slab.operation?.values ?? {}, "width")),
            actualLength: String(slabDimensionInches(slab.operation?.values ?? {}, "length")),
            billedHeight: "",
            billedLength: "",
            lot: slab.operation?.values.lot ?? "",
          },
        }
    ),
    selectedIds: slabs.map((slab) => slab.id).filter((id) => draft.selectedIds.includes(id)),
  };
}

/**
 * One picked lot as the record shape the booking helpers read: its lot row (members in the stored
 * order, which `bookingSlabs` reverses) and its member slabs with their dimensions and status. The
 * read returns the members in `bookingSlabs` order, so they are reversed here.
 */
export function bookingLotRecords(
  records: FactoryRecords,
  reserved: ReservedSlabIds,
  lots: readonly BookingLotSlabs[]
): { records: FactoryRecords; reserved: ReservedSlabIds } {
  if (lots.length === 0) return { records, reserved };
  const knownLots = new Set(records.lots.map((lot) => lot.id));
  const knownSlabs = new Set(records.slabs.map((slab) => slab.id));
  const extraLots = lots.filter((lot) => !knownLots.has(lot.lotId));
  if (extraLots.length === 0) return { records, reserved };
  const nextReserved = new Set(reserved);
  const lotRows: FactoryRecord[] = [];
  const slabRows: FactoryRecord[] = [];
  for (const lot of extraLots) {
    const members = [...lot.slabs].reverse();
    for (const slab of members) {
      if (slab.reserved) nextReserved.add(slab.code);
    }
    lotRows.push({
      date: "",
      id: lot.lotId,
      material: lot.material,
      operation: {
        id: lot.lotId,
        lines: [],
        selectedIds: members.map((slab) => slab.code),
        values: { lotName: lot.name },
      },
      party: "",
      quantity: String(lot.slabs.length),
      related: lot.slabs.map((slab) => slab.code).join(", "),
    });
    for (const slab of lot.slabs) {
      if (knownSlabs.has(slab.code)) continue;
      slabRows.push({
        date: "",
        id: slab.code,
        material: lot.material,
        operation: {
          id: slab.code,
          lines: [],
          selectedIds: [],
          values: {
            dimensionUnit: "in",
            length: slab.length,
            lot: lot.lotId,
            thickness: slab.thickness,
            width: slab.height,
          },
        },
        party: "",
        quantity: "1",
        related: "",
        status: slab.status as RecordStatus,
      });
    }
  }
  return {
    records: {
      ...records,
      lots: [...records.lots, ...lotRows],
      slabs: [...records.slabs, ...slabRows],
    },
    reserved: nextReserved,
  };
}

function nextBookingReference(bookings: readonly SaleBooking[]): string {
  const sequence =
    bookings.reduce(
      (max, booking) => Math.max(max, Number(booking.id.replace("BKG-", "")) || 0),
      0
    ) + 1;
  return `BKG-${sequence}`;
}

function bookingBaseDraft(id: string): FactoryDraft {
  return {
    id,
    lines: [],
    lotIds: [],
    lotPrices: {},
    selectedIds: [],
    values: {
      booked: format(new Date(), "yyyy-MM-dd"),
      measurementUnit: "in",
      notes: "",
    },
  };
}

export function newBookingDraft(
  records: FactoryRecords,
  lotIds: string[] = [],
  reserved: ReservedSlabIds = NO_RESERVATIONS
): FactoryDraft {
  return withBookingLots(
    bookingBaseDraft(nextBookingReference(records.bookings)),
    lotIds,
    records,
    reserved
  );
}

/** The booking's first draft from a form context; `nextReference` is the read's `BKG-n`. */
export function newBookingDraftFromContext(
  context: FactoryFormContext,
  lotIds: string[] = [],
  reserved: ReservedSlabIds = NO_RESERVATIONS
): FactoryDraft {
  return withBookingLots(
    bookingBaseDraft(context.nextReference ?? nextBookingReference(context.records.bookings)),
    lotIds,
    context.records,
    reserved
  );
}

export function prepareBookingDraft(input: FactoryDraft): FactoryDraft {
  const selected = new Set(input.selectedIds);
  const { allowance: _legacyAllowance, ...values } = input.values;
  return {
    ...input,
    lines: input.lines
      .filter((line) => selected.has(line.id))
      .map((line) => ({
        ...line,
        values: {
          ...line.values,
          actual: String(bookingArea(line.values, "actual")),
          billed: String(bookingArea(line.values, "billed")),
        },
      })),
    values,
  };
}

/**
 * Booking totals. Actual and billed are the summed 2 dp line areas in sq. ft.; revenue is each
 * lot's summed billed area × its agreed rate (unrounded); allowance % is
 * (actual − billed) ÷ actual × 100, null until every line has positive measurements; average is
 * revenue ÷ billed area (₹ per sq. ft.). `chargeable` equals `billed` because a booking bills the
 * measured area.
 */
export function bookingTotals(input: FactoryDraft) {
  const draft = prepareBookingDraft(input);
  const actual = draft.lines.reduce((sum, line) => sum + Number(line.values.actual), 0);
  const billed = draft.lines.reduce((sum, line) => sum + Number(line.values.billed), 0);
  const measured = draft.lines.every(
    (line) => Number(line.values.actual) > 0 && Number(line.values.billed) > 0
  );
  const lots = (draft.lotIds ?? []).map((lotId) => {
    const lines = draft.lines.filter((line) => line.values.lot === lotId);
    const area = lines.reduce((sum, line) => sum + Number(line.values.billed), 0);
    const price = draft.lotPrices?.[lotId] ?? "";
    return {
      area,
      count: lines.length,
      lotId,
      price,
      revenue: area * Number(price || 0),
    };
  });
  const revenue = lots.reduce((sum, lot) => sum + lot.revenue, 0);
  return {
    actual,
    allowance: measured ? getSaleAllowance(actual, billed) : null,
    average: billed > 0 ? revenue / billed : 0,
    billed,
    chargeable: billed,
    count: draft.selectedIds.length,
    lots,
    priced: lots.every((lot) => lot.price.trim() !== ""),
    revenue,
  };
}

function validateBookingSelection(
  draft: FactoryDraft,
  records: FactoryRecords,
  reserved: ReservedSlabIds = NO_RESERVATIONS
): void {
  const lots = draft.lotIds ?? [];
  if (!bookingLotSelectionSchema.safeParse(lots).success)
    throw new Error("Select at least one distinct available lot.");
  const eligible = new Set(availableBookingLots(records, reserved).map((lot) => lot.id));
  if (lots.some((id) => !eligible.has(id)))
    throw new Error("A selected lot is no longer available. Refresh the lot selection.");
  if (!bookingSlabSelectionSchema.safeParse(draft.selectedIds).success)
    throw new Error("Select at least one distinct slab.");
  if (
    draft.lines.length !== draft.selectedIds.length ||
    !bookingMeasurementRowsSchema.safeParse(draft.lines).success
  )
    throw new Error("Every selected slab needs one measurement row.");
  if (lots.some((id) => !draft.lines.some((line) => line.values.lot === id)))
    throw new Error("Each selected lot must contain at least one selected slab.");
}

function validateBookingLine(
  line: Omit<FactoryLine, "values"> & { values: BookingLineValues },
  sourceValues: Record<string, string>,
  complete: boolean
): void {
  for (const [field, source] of [
    ["actualLength", "length"],
    ["actualHeight", "width"],
  ] as const) {
    const actual = bookingActualDimensionSchema.safeParse(line.values[field]);
    if (!actual.success || Math.abs(actual.data - slabDimensionInches(sourceValues, source)) > 1e-8)
      throw new Error(
        "Actual dimensions must match inventory. Reopen the booking to refresh measurements."
      );
  }
  const schema = complete
    ? bookingBilledMeasurementsSchema
    : bookingRestoredBilledMeasurementsSchema;
  const billed = schema.safeParse({
    billedHeight: line.values.billedHeight ?? "",
    billedLength: line.values.billedLength ?? "",
  });
  if (!billed.success)
    throw new Error("Enter positive billed length and height for every selected slab.");
  if (complete && bookingArea(line.values, "billed") <= 0)
    throw new Error("Billed area must be at least 0.01 sq. ft. per slab.");
  if (!Number.isFinite((billed.data.billedLength ?? 0) * (billed.data.billedHeight ?? 0)))
    throw new Error("Billed dimensions are too large.");
}

function validateBookingTerms(draft: FactoryDraft, complete: boolean): void {
  if (!bookingDateSchema.safeParse(draft.values.booked).success)
    throw new Error("Enter a valid booking date.");
  for (const id of draft.lotIds ?? []) {
    const price = draft.lotPrices?.[id] ?? "";
    const schema = complete ? bookingRequiredPriceSchema : bookingOptionalPriceSchema;
    if (!schema.safeParse(price).success)
      throw new Error("An admin must enter a positive agreed price for every lot before dispatch.");
  }
  const totals = bookingTotals(draft);
  if (![totals.actual, totals.billed, totals.revenue, totals.chargeable].every(Number.isFinite))
    throw new Error("Measurements or prices are too large.");
}

/**
 * The booking form's own checks, run before its request: everything decidable from the draft and the
 * rows the form already read (its lots, their members and the reservation flags). A rule that needs
 * rows the form does not carry — another booking, every booking reference — is the server's, which
 * raises the same message.
 *
 * `customerIds` are the customers the form's lookup returned, and `reserved` the slabs another
 * active booking holds. `bookingId` is the reference being edited, which may not change.
 */
export function validateBookingDraft(
  draft: FactoryDraft,
  records: FactoryRecords,
  options: {
    bookingId?: string;
    customerIds: readonly string[];
    mode?: "restore" | "save" | "dispatch";
    reserved?: ReservedSlabIds;
  }
): void {
  const { bookingId, customerIds, mode = "save", reserved = NO_RESERVATIONS } = options;
  const customerKnown = Boolean(draft.customerId) && customerIds.includes(draft.customerId ?? "");
  if (!customerKnown || (draft.customers?.length ?? 0) > 0)
    throw new Error("Select one existing customer for this sale.");
  if (!bookingReferenceSchema.safeParse(draft.id).success || (bookingId && bookingId !== draft.id))
    throw new Error("The booking reference cannot be changed.");
  validateBookingSelection(draft, records, reserved);
  const candidates = new Map(bookingSlabs(draft, records, reserved).map((slab) => [slab.id, slab]));
  for (const id of draft.selectedIds) {
    const slab = candidates.get(id);
    const line = draft.lines.find((item) => item.id === id);
    if (!(slab && line) || line.values.lot !== slab.operation?.values.lot)
      throw new Error("Selected slabs must belong to the selected available lots.");
    validateBookingLine(line, slab.operation?.values ?? {}, mode !== "restore");
  }
  validateBookingTerms(draft, mode === "dispatch");
}

/**
 * A booking with a completed dispatch keeps its customer and booked date; only the remaining slabs
 * and terms may change. The server refuses the same pair with the same message.
 */
export function validateDispatchedBookingTerms(draft: FactoryDraft, saved: FactoryDraft): void {
  if (draft.customerId !== saved.customerId || draft.values.booked !== saved.values.booked)
    throw new Error(
      "Customer and booking date cannot change after the first dispatch. Edit only the remaining slabs and terms."
    );
}

export function selectBookingSlabs(input: FactoryDraft, selectedIds: string[]): FactoryDraft {
  const draft = prepareBookingDraft({ ...input, selectedIds });
  const lotIds = (draft.lotIds ?? []).filter((lotId) =>
    draft.lines.some((line) => line.values.lot === lotId)
  );
  return {
    ...draft,
    lotIds,
    lotPrices: Object.fromEntries(lotIds.map((lotId) => [lotId, draft.lotPrices?.[lotId] ?? ""])),
  };
}
