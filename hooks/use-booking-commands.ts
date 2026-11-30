"use client";

import { useCallback, useMemo } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { useWriteFailure } from "@/hooks/use-write-failure";
import { bookingDraftPayload, bookingUuidOf, slabUuidOf } from "@/lib/factory/booking-payloads";
import { createRecordId } from "@/lib/factory/create-record-id";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import {
  unknownBookingActionError,
  unknownBookingCreateError,
  unknownBookingDispatchError,
  unknownBookingEditError,
} from "@/lib/factory/write-errors";
import type { WriteKind } from "@/queries/invalidation";
import { useCancelSaleBooking } from "@/queries/sale-bookings/use-cancel-sale-booking";
import { useCreateSaleBooking } from "@/queries/sale-bookings/use-create-sale-booking";
import { useDispatchSaleBooking } from "@/queries/sale-bookings/use-dispatch-sale-booking";
import { useRequestSaleDispatch } from "@/queries/sale-bookings/use-request-sale-dispatch";
import { useReviewSaleBooking } from "@/queries/sale-bookings/use-review-sale-booking";
import { useReviewSaleDispatch } from "@/queries/sale-bookings/use-review-sale-dispatch";
import { useSaveSaleBooking } from "@/queries/sale-bookings/use-save-sale-booking";
import { useWithdrawSaleDispatch } from "@/queries/sale-bookings/use-withdraw-sale-dispatch";
import type { FactoryWriteIds } from "@/types/factory-edit-record";
import type {
  BookingCancelInput,
  BookingDispatchInput,
  BookingDispatchRequestInput,
  BookingDispatchReviewInput,
  BookingDispatchWithdrawInput,
  BookingReviewInput,
  BookingSaveInput,
  BookingSaveResult,
} from "@/types/factory-writes";

/** The booking commands the bookings workspace sends; the workspace owns the toast. */
export function useBookingCommands() {
  const userId = useSessionUserId();
  const writeFailure = useWriteFailure();
  const createBookingMutation = useCreateSaleBooking(userId);
  const saveBookingMutation = useSaveSaleBooking(userId);
  const reviewBookingMutation = useReviewSaleBooking(userId);
  const cancelBookingMutation = useCancelSaleBooking(userId);
  const dispatchBookingMutation = useDispatchSaleBooking(userId);
  const requestDispatchMutation = useRequestSaleDispatch(userId);
  const reviewDispatchMutation = useReviewSaleDispatch(userId);
  const withdrawDispatchMutation = useWithdrawSaleDispatch(userId);

  /** A server refusal is shown as it is; anything else leaves the outcome unknown. */
  const bookingFailure = useCallback(
    (error: unknown, unknownOutcome: (cause: unknown) => Error, write: WriteKind) =>
      writeFailure(error, unknownOutcome, write),
    [writeFailure]
  );

  /** A refusal that another member may already have resolved reads again before the message shows. */
  const staleBookingFailure = useCallback(
    (error: unknown, unknownOutcome: (cause: unknown) => Error, write: WriteKind) =>
      writeFailure(error, unknownOutcome, write, { refreshOn400: true }),
    [writeFailure]
  );

  const createBooking = useCallback(
    async (
      draft: FactoryDraft,
      requestId: string | null,
      ids: FactoryWriteIds | undefined
    ): Promise<BookingSaveResult> => {
      const payload = bookingDraftPayload(draft, ids);
      try {
        const result = await createBookingMutation.mutateAsync({
          ...payload,
          requestId: requestId ?? createRecordId(),
        });
        return { pendingChange: false, selectedId: `BKG-${result.bookingNumber}` };
      } catch (error) {
        throw await bookingFailure(error, unknownBookingCreateError, "booking");
      }
    },
    [bookingFailure, createBookingMutation]
  );

  const editBooking = useCallback(
    async (
      bookingCode: string,
      expectedRevision: number | null,
      draft: FactoryDraft,
      ids: FactoryWriteIds | undefined,
      recordId: string | undefined
    ): Promise<BookingSaveResult> => {
      if (expectedRevision === null) {
        throw new Error("This booking no longer exists. Reload and try again.");
      }
      const bookingId = bookingUuidOf(recordId);
      const payload = bookingDraftPayload(draft, ids);
      try {
        const result = await saveBookingMutation.mutateAsync({
          bookingId,
          input: { ...payload, expectedRevision },
        });
        return { pendingChange: result.pendingChange, selectedId: bookingCode };
      } catch (error) {
        throw await bookingFailure(error, unknownBookingEditError, "booking");
      }
    },
    [bookingFailure, saveBookingMutation]
  );

  /** Create a booking, or save an edit (an employee's edit becomes a proposal). */
  const saveBooking = useCallback(
    (input: BookingSaveInput): Promise<BookingSaveResult> =>
      input.editingId
        ? editBooking(
            input.editingId,
            input.expectedRevision,
            input.draft,
            input.ids,
            input.recordId
          )
        : createBooking(input.draft, input.requestId, input.ids),
    [createBooking, editBooking]
  );

  /** Approve or reject a pending change. */
  const reviewBooking = useCallback(
    async ({
      approve,
      bookingCode: _bookingCode,
      expectedRevision,
      recordId,
    }: BookingReviewInput): Promise<void> => {
      const bookingId = bookingUuidOf(recordId);
      try {
        await reviewBookingMutation.mutateAsync({
          bookingId,
          input: { approve, expectedRevision },
        });
      } catch (error) {
        throw await bookingFailure(error, unknownBookingActionError, "booking");
      }
    },
    [bookingFailure, reviewBookingMutation]
  );

  /** Cancel a booking and release its remaining reservations. */
  const cancelBooking = useCallback(
    async ({
      bookingCode: _bookingCode,
      expectedRevision,
      recordId,
    }: BookingCancelInput): Promise<void> => {
      const bookingId = bookingUuidOf(recordId);
      try {
        await cancelBookingMutation.mutateAsync({
          bookingId,
          input: { expectedRevision },
        });
      } catch (error) {
        throw await bookingFailure(error, unknownBookingActionError, "booking");
      }
    },
    [bookingFailure, cancelBookingMutation]
  );

  /** Dispatch a load of remaining slabs to a sale. */
  const dispatchBooking = useCallback(
    async ({
      bookingCode: _bookingCode,
      dispatchedOn,
      expectedRevision,
      ids,
      recordId,
      requestId,
      selectedIds,
    }: BookingDispatchInput): Promise<void> => {
      const bookingId = bookingUuidOf(recordId);
      const slabIds = selectedIds.map((slabCode) => slabUuidOf(ids, slabCode));
      try {
        await dispatchBookingMutation.mutateAsync({
          bookingId,
          input: {
            dispatchedOn,
            expectedRevision,
            requestId: requestId ?? createRecordId(),
            slabIds,
          },
        });
      } catch (error) {
        throw await bookingFailure(error, unknownBookingDispatchError, "dispatch");
      }
    },
    [bookingFailure, dispatchBookingMutation]
  );

  /** Record an employee's dispatch request for an administrator. */
  const requestDispatchBooking = useCallback(
    async ({
      bookingCode: _bookingCode,
      expectedRevision,
      ids,
      recordId,
      requestId,
      selectedIds,
    }: BookingDispatchRequestInput): Promise<void> => {
      const bookingId = bookingUuidOf(recordId);
      const slabIds = selectedIds.map((slabCode) => slabUuidOf(ids, slabCode));
      try {
        await requestDispatchMutation.mutateAsync({
          bookingId,
          input: {
            expectedRevision,
            requestId: requestId ?? createRecordId(),
            slabIds,
          },
        });
      } catch (error) {
        throw await bookingFailure(error, unknownBookingDispatchError, "dispatchRequest");
      }
    },
    [bookingFailure, requestDispatchMutation]
  );

  /** Approve (writing the load) or reject a pending dispatch request. */
  const reviewDispatchRequest = useCallback(
    async ({
      approve,
      bookingCode: _bookingCode,
      expectedRevision,
      recordId,
    }: BookingDispatchReviewInput): Promise<void> => {
      const bookingId = bookingUuidOf(recordId);
      try {
        await reviewDispatchMutation.mutateAsync({
          bookingId,
          input: { approve, expectedRevision },
        });
      } catch (error) {
        throw await staleBookingFailure(error, unknownBookingActionError, "dispatch");
      }
    },
    [reviewDispatchMutation, staleBookingFailure]
  );

  /** Discard a pending dispatch request. */
  const withdrawDispatchRequest = useCallback(
    async ({
      bookingCode: _bookingCode,
      expectedRevision,
      recordId,
    }: BookingDispatchWithdrawInput): Promise<void> => {
      const bookingId = bookingUuidOf(recordId);
      try {
        await withdrawDispatchMutation.mutateAsync({
          bookingId,
          input: { expectedRevision },
        });
      } catch (error) {
        throw await staleBookingFailure(error, unknownBookingActionError, "dispatchRequest");
      }
    },
    [staleBookingFailure, withdrawDispatchMutation]
  );

  return useMemo(
    () => ({
      cancelBooking,
      dispatchBooking,
      requestDispatchBooking,
      reviewBooking,
      reviewDispatchRequest,
      saveBooking,
      withdrawDispatchRequest,
    }),
    [
      cancelBooking,
      dispatchBooking,
      requestDispatchBooking,
      reviewBooking,
      reviewDispatchRequest,
      saveBooking,
      withdrawDispatchRequest,
    ]
  );
}
