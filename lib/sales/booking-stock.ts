import type { FactoryRecords } from "@/lib/factory/factory-operations";
import type { SaleBooking } from "@/types/sale-booking";

export function isActiveBooking(booking: Pick<SaleBooking, "status">): boolean {
  return booking.status === "Booked" || booking.status === "Partially dispatched";
}

export function bookingReservedSlabIds(booking: SaleBooking): string[] {
  return [
    ...new Set([...booking.draft.selectedIds, ...(booking.pendingChange?.draft.selectedIds ?? [])]),
  ];
}

/** The slab ids active bookings reserve, as a form's own reads report them. */
export type ReservedSlabIds = ReadonlySet<string>;

export function slabReservedBy(
  records: FactoryRecords,
  slabId: string,
  exceptBookingId?: string,
  reserved?: ReservedSlabIds
): boolean {
  // A form that carries a reservation flag per slab (`booking_lot_slabs`) reads that set instead of
  // every booking row; the flag already excludes the booking the form edits.
  if (reserved) return reserved.has(slabId);
  return records.bookings.some(
    (booking) =>
      booking.id !== exceptBookingId &&
      isActiveBooking(booking) &&
      bookingReservedSlabIds(booking).includes(slabId)
  );
}

export function slabIsReserved(records: FactoryRecords, slabId: string): boolean {
  return slabReservedBy(records, slabId);
}
