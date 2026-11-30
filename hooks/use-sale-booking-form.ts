"use client";

import {
  type ChangeEvent,
  type FormEvent,
  type SetStateAction,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRole } from "@/components/providers/role-provider";
import { useFormDraftState } from "@/hooks/use-form-draft-state";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import {
  newBookingDraftFromContext,
  prepareBookingDraft,
  storeBookingDimension,
  validateBookingDraft,
  validateDispatchedBookingTerms,
  withBookingLots,
} from "@/lib/sales/sale-bookings";
import { withSaleCustomer } from "@/lib/sales/sale-customers";
import type { SaleBookingFormValues } from "@/types/factory-form";
import type { BookingUnit } from "@/types/sale-booking";

function updateBookingDimension(
  draft: FactoryDraft,
  id: string,
  field: string,
  value: string,
  unit: BookingUnit
): FactoryDraft {
  if (!draft.selectedIds.includes(id)) return draft;
  const line = draft.lines.find((item) => item.id === id);
  if (!line) return draft;
  const values = { ...line.values, [field]: storeBookingDimension(value, unit) };
  const lines = draft.lines.map((item) => (item.id === id ? { ...item, values } : item));
  return { ...draft, lines };
}

function updateBookingDraftValue(
  draft: FactoryDraft,
  key: string,
  value: string,
  unit: BookingUnit
): FactoryDraft {
  const [id, field] = key.split("::");
  if (id === "price" && field) {
    return { ...draft, lotPrices: { ...draft.lotPrices, [field]: value } };
  }
  if (field) return updateBookingDimension(draft, id, field, value, unit);
  return { ...draft, values: { ...draft.values, [key]: value } };
}

interface SaleBookingFormHookInput extends SaleBookingFormValues {
  /**
   * A create whose own read is still loading: the draft keeps a blank id and takes
   * `context.nextReference` when it lands. A recovered or edited draft never sets it.
   */
  awaitingContext?: boolean;
}

export function useSaleBookingForm(input: SaleBookingFormHookInput) {
  const {
    awaitingContext,
    context,
    customers,
    hasDispatches,
    initialCustomerId,
    initialDraft,
    initialLotId,
    onLotsChange,
    onSave,
    reservedSlabIds,
  } = input;
  const { role } = useRole();
  // Frozen at mount: a create passes this only while its own read is in flight, so the draft starts
  // blank and the read's reference fills it once. A recovered or edited draft keeps its id.
  const [awaitingReference] = useState(
    () => awaitingContext === true && initialDraft === undefined
  );
  const {
    complete,
    draft: storedDraft,
    setDraft: setStoredDraft,
  } = useFormDraftState(() => {
    const created = initialDraft
      ? {
          ...withBookingLots(
            initialDraft,
            initialDraft.lotIds ?? [],
            context.records,
            reservedSlabIds
          ),
          selectedIds: initialDraft.selectedIds,
        }
      : withSaleCustomer(
          newBookingDraftFromContext(context, initialLotId ? [initialLotId] : [], reservedSlabIds),
          initialCustomerId
        );
    return awaitingReference ? { ...created, id: "" } : created;
  });
  // Only the blank id a still-loading read left is filled; a draft that already has a reference,
  // recovered or edited, keeps it. The fill follows the read rather than the mount, so a recovered
  // create that was saved with a blank id is numbered once its (possibly cached) read answers.
  const reference = context.nextReference?.trim();
  const withReference = useCallback(
    (next: FactoryDraft): FactoryDraft =>
      initialDraft === undefined && !next.id.trim() && reference
        ? { ...next, id: reference }
        : next,
    [initialDraft, reference]
  );
  const draft = useMemo(() => withReference(storedDraft), [storedDraft, withReference]);
  const setDraft = useCallback(
    (action: SetStateAction<FactoryDraft>) => {
      setStoredDraft((current) =>
        withReference(typeof action === "function" ? action(current) : action)
      );
    },
    [setStoredDraft, withReference]
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const unit: BookingUnit = draft.values.measurementUnit === "cm" ? "cm" : "in";
  // The workspace reads every lot the draft names that its context does not carry.
  const { lotIds } = draft;
  useEffect(() => {
    onLotsChange(lotIds ?? []);
  }, [lotIds, onLotsChange]);
  // A picked lot's members arrive after the pick, so the lines are filled in then.
  useEffect(() => {
    setDraft((current) =>
      withBookingLots(current, current.lotIds ?? [], context.records, reservedSlabIds)
    );
  }, [context.records, reservedSlabIds, setDraft]);
  const update = useCallback(
    (next: FactoryDraft) => {
      setDraft(next);
      setError(null);
    },
    [setDraft]
  );
  const updateValue = useCallback(
    (key: string, value: string) => {
      setDraft((current) => updateBookingDraftValue(current, key, value, unit));
      setError(null);
    },
    [unit, setDraft]
  );
  const updateCustomer = useCallback(
    (customerId: string | undefined) => {
      setDraft((current) => withSaleCustomer(current, customerId));
      setError(null);
    },
    [setDraft]
  );
  const updateLots = useCallback(
    (nextLotIds: string[]) => {
      // The chips and the loading row show the pick at once; the lines follow when the lot's read
      // answers (`booking_lot_slabs`), or immediately for a lot the context already carries.
      onLotsChange(nextLotIds);
      setDraft((current) => withBookingLots(current, nextLotIds, context.records, reservedSlabIds));
      setError(null);
    },
    [context, onLotsChange, reservedSlabIds, setDraft]
  );
  const updateNotes = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) => updateValue("notes", event.target.value),
    [updateValue]
  );
  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setError(null);
      // A create can paint before its read supplies the reference; a blank id has nothing valid to
      // validate or send yet, and the save button is disabled for the same reason.
      if (draft.id.trim() === "") return;
      const preparedDraft = prepareBookingDraft(draft);
      // The draft's own checks run before the request: no call is sent when one fails. A rule that
      // compares the draft with other bookings is the server's (same messages).
      try {
        if (hasDispatches && initialDraft) {
          validateDispatchedBookingTerms(preparedDraft, initialDraft);
        }
        validateBookingDraft(preparedDraft, context.records, {
          ...(initialDraft ? { bookingId: initialDraft.id } : {}),
          customerIds: customers.map((customer) => customer.customerId),
          reserved: reservedSlabIds,
        });
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Unable to save the booking.");
        return;
      }
      setSubmitting(true);
      try {
        await onSave(preparedDraft);
        complete();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Unable to save the booking.");
      } finally {
        setSubmitting(false);
      }
    },
    [complete, context, customers, draft, hasDispatches, initialDraft, onSave, reservedSlabIds]
  );
  return {
    draft,
    error,
    role,
    submit,
    submitting,
    unit,
    update,
    updateCustomer,
    updateLots,
    updateNotes,
    updateValue,
  };
}
