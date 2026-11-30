"use client";

import { useCallback, useId, useMemo } from "react";
import { AsyncOptionCombobox } from "@/components/forms/fields/async-option-combobox";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { Field, FieldLabel } from "@/components/ui/field";
import { fetchSaleBookingLotCandidates } from "@/fetchers/sale-booking-lot-candidates";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal, type FactoryDraft, type FactoryRecords } from "@/lib/factory/factory-operations";
import { slabAreaSqFt } from "@/lib/factory/slab-dimensions";
import { type ReservedSlabIds, slabReservedBy } from "@/lib/sales/booking-stock";
import { saleBookingsKeys } from "@/queries/sale-bookings/keys";
import type { SaleBookingLotCandidate } from "@/types/sale-bookings";
import { pluralize } from "@/utils/pluralize";

const BOOKING_CODE = /^#?BKG-(\d+)$/;
const LOT_PREFIX = "LOT-";

interface BookingLotSelectProps {
  draft: FactoryDraft;
  onChange: (lotIds: string[]) => void;
  records: FactoryRecords;
  reserved: ReservedSlabIds;
}

/** The value the picker stores for an option: the lot's `LOT-n` code. */
function optionValue(option: SaleBookingLotCandidate): string {
  return option.lotCode;
}

/**
 * The booking's lot picker: the candidate lots read a page at a time as they are searched and
 * scrolled, and every draft lot stays named by its own row even when its page is not loaded. The
 * labels, the order (`lot_number desc`) and the empty text are the picker's own.
 */
export function BookingLotSelect({ draft, onChange, records, reserved }: BookingLotSelectProps) {
  const id = useId();
  const userId = useSessionUserId();
  const bookingNumber = draft.id.match(BOOKING_CODE)?.[1] ?? null;
  const fetcher = useCallback(
    (search: string, page: number, pageSize: number, signal: AbortSignal) =>
      fetchSaleBookingLotCandidates(
        userId,
        {
          bookingNumber: bookingNumber === null ? null : Number(bookingNumber),
          page,
          pageSize,
          search,
        },
        signal
      ),
    [bookingNumber, userId]
  );
  const queryKey = useCallback(
    (search: string) =>
      saleBookingsKeys.lotCandidates(
        userId,
        bookingNumber === null ? null : Number(bookingNumber),
        search
      ),
    [bookingNumber, userId]
  );
  const lotIds = draft.lotIds ?? [];
  // The chosen lots' own rows, so a chip is labelled before (or without) its candidate page.
  const selected = useMemo<SaleBookingLotCandidate[]>(
    () =>
      lotIds.map((lotCode) => {
        const lot = records.lots.find((record) => record.id === lotCode);
        const members = records.slabs.filter(
          (slab) =>
            lot?.operation?.selectedIds.includes(slab.id) &&
            slab.status === "In lot" &&
            !slabReservedBy(records, slab.id, undefined, reserved)
        );
        return {
          area: members.reduce((sum, slab) => sum + slabAreaSqFt(slab.operation?.values ?? {}), 0),
          availableSlabs: members.length,
          lotCode,
          lotNumber: Number(lotCode.slice(LOT_PREFIX.length)),
          material: lot?.material ?? "",
          name: lot?.operation?.values.lotName ?? "",
          reservedSlabs: 0,
        };
      }),
    [lotIds, records, reserved]
  );
  // `getBookingLotLabel`: the lot code with its name, from the form's own records when it has the
  // lot, else the candidate row the server returned.
  const labelOf = useCallback(
    (option: SaleBookingLotCandidate) => {
      const name =
        records.lots.find((lot) => lot.id === option.lotCode)?.operation?.values.lotName ??
        option.name;
      const reference = formatFactoryCode(option.lotCode);
      return name ? `${reference} · ${name}` : reference;
    },
    [records]
  );
  const renderOption = useCallback(
    (option: SaleBookingLotCandidate) => (
      <div className="flex min-w-0 flex-col gap-1">
        <span className="wrap-break-word">{labelOf(option)}</span>
        <span className="wrap-break-word text-muted-foreground">
          {option.material} · {pluralize(option.availableSlabs, "available slab")} ·{" "}
          {decimal(option.area)} sq. ft.
        </span>
      </div>
    ),
    [labelOf]
  );
  return (
    <Field>
      <FieldLabel htmlFor={id}>Lots to measure</FieldLabel>
      <AsyncOptionCombobox
        aria-label="Lots to measure"
        emptyText="No available lots found."
        fetcher={fetcher}
        getOptionLabel={labelOf}
        getOptionValue={optionValue}
        id={id}
        multiple
        onChange={onChange}
        placeholder={lotIds.length ? "Add another lot…" : "Search lot name or material…"}
        queryKey={queryKey}
        renderOption={renderOption}
        selected={selected}
        value={lotIds}
      />
    </Field>
  );
}
