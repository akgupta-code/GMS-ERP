"use client";

import { format } from "date-fns";
import { type FormEvent, useCallback, useState } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useFormDraftState } from "@/hooks/use-form-draft-state";
import { selectBookingSlabs } from "@/lib/sales/sale-bookings";
import type { DispatchFormInput } from "@/types/factory-form";

export function useDispatchForm({
  booking,
  onSave,
}: Pick<DispatchFormInput, "booking" | "onCancel" | "onSave">) {
  const { role } = useRole();
  const { complete, draft, setDraft } = useFormDraftState(() => ({
    ...booking.draft,
    selectedIds: [],
    values: { ...booking.draft.values, dispatchDate: format(new Date(), "yyyy-MM-dd") },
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
  const loadDraft = selectBookingSlabs(booking.draft, selectedIds);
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
