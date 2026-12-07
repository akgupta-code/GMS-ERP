"use client";

import { format } from "date-fns";
import { type FormEvent, useCallback, useState } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useFormDraftState } from "@/hooks/use-form-draft-state";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import { selectBookingSlabs } from "@/lib/sales/sale-bookings";
import type { DispatchFormInput } from "@/types/factory-form";
import type { SaleBooking } from "@/types/sale-booking";

/** What the form shows while its booking is still on the way; it remounts once the booking lands. */
const BLANK_BOOKING_DRAFT: FactoryDraft = {
  id: "",
  lines: [],
  lotIds: [],
  lotPrices: {},
  selectedIds: [],
  values: {},
};

interface DispatchFormHookInput extends Pick<DispatchFormInput, "onSave"> {
  /** Absent until the booking's read lands. */
  booking?: SaleBooking;
}

export function useDispatchForm({ booking, onSave }: DispatchFormHookInput) {
  const { role } = useRole();
  const bookingDraft = booking?.draft ?? BLANK_BOOKING_DRAFT;
  const { complete, draft, setDraft } = useFormDraftState(() => ({
    ...bookingDraft,
    selectedIds: [],
    values: { ...bookingDraft.values, dispatchDate: format(new Date(), "yyyy-MM-dd") },
  }));
  const date = draft.values.dispatchDate;
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { selectedIds } = draft;
  const selectSlabs = useCallback(
    (ids: string[]) => {
      setDraft((current) => ({ ...current, selectedIds: ids }));
      setConfirmed(false);
      setError(null);
    },
    [setDraft]
  );
  const loadDraft = selectBookingSlabs(bookingDraft, selectedIds);
  const updateValue = useCallback(
    (_key: string, value: string) => {
      setDraft((current) => ({ ...current, values: { ...current.values, dispatchDate: value } }));
      setError(null);
    },
    [setDraft]
  );
  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setError(null);
      if (!selectedIds.length) {
        setError("Select the booked slabs being collected in this dispatch.");
        return;
      }
      if (!confirmed) {
        setError("Confirm the loaded slabs before dispatch.");
        return;
      }
      setSubmitting(true);
      try {
        await onSave(date, selectedIds);
        complete();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Unable to dispatch this booking.");
      } finally {
        setSubmitting(false);
      }
    },
    [complete, confirmed, date, onSave, selectedIds]
  );
  return {
    bookingDraft,
    confirmed,
    date,
    error,
    loadDraft,
    role,
    selectedIds,
    selectSlabs,
    setConfirmed,
    submit,
    submitting,
    updateValue,
  };
}
