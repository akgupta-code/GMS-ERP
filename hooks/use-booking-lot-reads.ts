"use client";

import { useCallback, useMemo, useState } from "react";
import { bookingLotRecords } from "@/lib/sales/sale-bookings";
import { useSaleBookingLotSlabs } from "@/queries/sale-bookings/use-sale-booking-lot-slabs";
import type { FactoryFormContext } from "@/types/factory-form-context";
import { LOT_PREFIX, lotNumbers } from "@/utils/booking-form";

export interface BookingLotReadsOptions {
  booking: number | null;
  /** The form's bounded context; undefined until its read answers. */
  context: FactoryFormContext | undefined;
  enabled: boolean;
  /** Which form the reported lots belong to, so another form's picks are ignored. */
  formKey: string;
  /** The slab codes another active booking reserves, from the read itself. */
  reservedSlabIds: readonly string[];
  userId: string;
}

/**
 * The draft's lots the context does not carry are read one at a time (`booking_lot_slabs`) and
 * merged into the form's records. The form reports the lots it names; a lot still being read shows
 * its loading row, and a picked lot's lines appear when its read answers.
 */
export function useBookingLotReads({
  booking,
  context,
  enabled,
  formKey,
  reservedSlabIds,
  userId,
}: BookingLotReadsOptions) {
  const [draftLots, setDraftLots] = useState<{ codes: readonly string[]; key: string }>({
    codes: [],
    key: "",
  });
  const onLotsChange = useCallback(
    (codes: readonly string[]) => setDraftLots({ codes: [...codes], key: formKey }),
    [formKey]
  );
  const draftLotCodes = draftLots.key === formKey ? draftLots.codes : [];
  const contextLotNumbers = useMemo(
    () =>
      new Set((context?.records.lots ?? []).map((lot) => Number(lot.id.slice(LOT_PREFIX.length)))),
    [context]
  );
  const readLotNumbers = useMemo(
    () => lotNumbers(draftLotCodes).filter((number) => !contextLotNumbers.has(number)),
    [contextLotNumbers, draftLotCodes]
  );
  const lotSlabs = useSaleBookingLotSlabs(userId, readLotNumbers, booking, enabled);
  const merged = useMemo(
    () =>
      context === undefined
        ? undefined
        : bookingLotRecords(context.records, new Set(reservedSlabIds), lotSlabs.rows),
    [context, lotSlabs.rows, reservedSlabIds]
  );
  const mergedContext = useMemo(
    () =>
      context === undefined || merged === undefined
        ? context
        : { ...context, records: merged.records },
    [context, merged]
  );
  const loadingLotCodes = useMemo(
    () => lotSlabs.pending.map((number) => `${LOT_PREFIX}${number}`),
    [lotSlabs.pending]
  );
  return { loadingLotCodes, merged, mergedContext, onLotsChange };
}
