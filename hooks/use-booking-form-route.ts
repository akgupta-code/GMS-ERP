"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { toast } from "@/components/ui/toast";
import { BOOKINGS_PATH, LOTS_PATH } from "@/constants/erp-navigation";
import { fetchLotDetail } from "@/fetchers/lot-detail";
import { fetchSaleBookingDetail } from "@/fetchers/sale-booking-detail";
import { fetchSaleBookingFormContext } from "@/fetchers/sale-booking-form-context";
import { useBookingCommands } from "@/hooks/use-booking-commands";
import { useBookingLotReads } from "@/hooks/use-booking-lot-reads";
import { useCommandRequestId } from "@/hooks/use-command-request-id";
import { useFormRouteExit } from "@/hooks/use-form-route-exit";
import { useWorkspaceNavigation } from "@/hooks/use-workspace-navigation";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import { formRecords } from "@/lib/factory/form-context";
import { useFormDrafts } from "@/lib/stores/form-drafts";
import { parseBookingStart } from "@/lib/validations/booking-route";
import type { FormDraftEntry } from "@/lib/validations/form-drafts";
import { parseFormRouteSearch } from "@/lib/validations/form-route";
import { useBookingCustomers } from "@/queries/booking-customers/use-booking-customers";
import { lotsKeys } from "@/queries/lots/keys";
import { saleBookingsKeys } from "@/queries/sale-bookings/keys";
import { useSaleBookingDispatchContext } from "@/queries/sale-bookings/use-sale-booking-dispatch-context";
import { useSaleBookingFormContext } from "@/queries/sale-bookings/use-sale-booking-form-context";
import type { FactoryEditSource } from "@/types/factory-edit-record";
import type { FactoryFormContext } from "@/types/factory-form-context";
import type { SaleBooking } from "@/types/sale-booking";
import type { SaleBookingDetail } from "@/types/sale-booking-detail";
import type { SaleBookingFormContextParams } from "@/types/sale-bookings";
import {
  type BookingEditor,
  bookingDraftResumeError,
  bookingDraftRoute,
  bookingNumber,
  draftEditor,
  type FormContextLoader,
  lotNumbers,
} from "@/utils/booking-form";

const CUSTOMER_OR_LOT_UNAVAILABLE = "The customer or available lot is no longer available.";
const BOOKING_UNCHECKED = "The booking could not be checked. Try again.";
const DRAFT_UNAVAILABLE = "The saved draft is no longer available.";
const ACTIVE_STATUSES = ["Booked", "Partially dispatched"];

/**
 * Whether the form's reads have landed: the editor, the form's context and, for a dispatch, its
 * booking. The form paints under the loading overlay until then; a failed read shows its own message
 * instead, so the overlay never holds the page. A plain create is never covered: it paints at once
 * and its reference fills in when the read lands.
 */
function bookingFormLoad(
  editor: BookingEditor | null,
  context: FactoryFormContext | undefined,
  booking: SaleBooking | null,
  error: Error | null,
  plainCreate: boolean
): { loaded: boolean; loading: boolean } {
  if (plainCreate) return { loaded: true, loading: false };
  const loaded =
    editor !== null && context !== undefined && (editor.dispatch !== true || booking !== null);
  const failed = editor !== null && context === undefined && error !== null;
  return { loaded, loading: !(loaded || failed) };
}

/**
 * A plain create: a customer at most, no lot and no resumed draft. It paints at once; a lot-led
 * create, an edit, a dispatch or a resumed draft waits for its reads under the overlay.
 */
function isPlainBookingCreate(
  mode: BookingFormRouteOptions["mode"],
  draftId: string | undefined,
  lotId: string | undefined
): boolean {
  return mode === "new" && draftId === undefined && lotId === undefined;
}

export interface BookingFormRouteOptions {
  /** The booking an edit or a dispatch route names (`BKG-n`); absent on the create route. */
  bookingCode?: string;
  mode: "new" | "edit" | "dispatch";
}

/**
 * The booking form a route opens: a create from a customer (and lot), a booking's edit, or its
 * dispatch. It runs the start checks the route's query names, resumes a saved draft, and refuses to
 * the route's return page with the existing message when a check fails. A refusal that names no
 * message is silent.
 */
export function useBookingFormRoute({ bookingCode, mode }: BookingFormRouteOptions) {
  const queryClient = useQueryClient();
  const userId = useSessionUserId();
  const { resolved: roleResolved, role } = useRole();
  const query = useSearchParams().toString();
  const start = useMemo(() => parseBookingStart(query), [query]);
  const search = useMemo(
    () => parseFormRouteSearch(mode === "edit" ? "edit" : "new", query),
    [mode, query]
  );
  const draftsHydrated = useFormDrafts((state) => state.hasHydrated);
  const customers = useBookingCustomers(userId);
  const customerRecords = customers.data ?? [];
  const { advance, leaveBack, leaveTo, returnTo } = useFormRouteExit({
    from: search.from,
    listPath: BOOKINGS_PATH,
    query,
    section: "bookings",
  });
  const navigate = useWorkspaceNavigation();
  const { complete: completeCreate, requestIdFor: createRequestIdFor } = useCommandRequestId();
  const { complete: completeDispatch, requestIdFor: dispatchRequestIdFor } = useCommandRequestId();
  const {
    dispatchBooking: dispatchBookingCommand,
    requestDispatchBooking: requestDispatchCommand,
    saveBooking: saveBookingCommand,
  } = useBookingCommands();
  const [editor, setEditor] = useState<BookingEditor | null>(null);

  const loadFormContext = useCallback<FormContextLoader>(
    (params) =>
      queryClient.fetchQuery({
        queryFn: ({ signal }) => fetchSaleBookingFormContext(userId, params, signal),
        queryKey: saleBookingsKeys.formContext(userId, params),
      }),
    [queryClient, userId]
  );
  const editSource = useMemo<FactoryEditSource>(
    () => ({
      load: () => Promise.resolve(null),
      resumeError: (entry) => bookingDraftResumeError(entry, loadFormContext),
    }),
    [loadFormContext]
  );

  async function readDetail(code: string): Promise<SaleBookingDetail | null> {
    try {
      return await queryClient.fetchQuery({
        queryFn: ({ signal }) => fetchSaleBookingDetail(userId, code, signal),
        queryKey: saleBookingsKeys.detail(userId, code),
      });
    } catch {
      toast.add({ title: BOOKING_UNCHECKED, type: "error" });
      return null;
    }
  }

  async function lotAvailable(lotId: string): Promise<boolean> {
    try {
      const lot = await queryClient.fetchQuery({
        queryFn: ({ signal }) => fetchLotDetail(userId, lotId, signal),
        queryKey: lotsKeys.detail(userId, lotId),
      });
      return lot.availableSlabs > 0;
    } catch {
      return false;
    }
  }

  // Each opener answers the editor the route paints, or null after the refusal's message (if any).
  async function openCreate(): Promise<BookingEditor | null> {
    const { customerId, lotId } = start;
    if (customerId === undefined) return null;
    const customer = customerRecords.find((item) => item.customerId === customerId);
    if (!customer) {
      toast.add({ title: CUSTOMER_OR_LOT_UNAVAILABLE, type: "error" });
      return null;
    }
    if (lotId !== undefined && !(await lotAvailable(lotId))) {
      toast.add({ title: CUSTOMER_OR_LOT_UNAVAILABLE, type: "error" });
      return null;
    }
    return { customerId, lotId };
  }

  async function openEdit(code: string): Promise<BookingEditor | null> {
    const detail = await readDetail(code);
    if (detail === null || !ACTIVE_STATUSES.includes(detail.status)) return null;
    return { bookingId: code };
  }

  async function openDispatch(code: string): Promise<BookingEditor | null> {
    const cached = queryClient.getQueryData<SaleBookingDetail>(
      saleBookingsKeys.detail(userId, code)
    );
    const detail = cached ?? (await readDetail(code));
    if (!detail?.readiness.canDispatch) return null;
    return { bookingId: code, dispatch: true, revision: detail.revision };
  }

  async function resumeDraft(draftId: string): Promise<BookingEditor | null> {
    const entry = useFormDrafts.getState().entries.find((item) => item.id === draftId);
    const next = entry ? draftEditor(entry, role) : null;
    const sourceMatches = entry?.sourceId === (mode === "new" ? undefined : bookingCode);
    if (!(entry && next && sourceMatches && next.dispatch === (mode === "dispatch"))) {
      toast.add({ title: DRAFT_UNAVAILABLE, type: "error" });
      return null;
    }
    let message: string | null;
    try {
      message = await editSource.resumeError(entry);
    } catch {
      message = BOOKING_UNCHECKED;
    }
    if (message) {
      toast.add({ title: message, type: "error" });
      return null;
    }
    return next;
  }

  const openRoute = useEffectEvent((): Promise<BookingEditor | null> => {
    if (search.draft !== undefined) return resumeDraft(search.draft);
    if (mode === "new") return openCreate();
    if (bookingCode === undefined) return Promise.resolve(null);
    return mode === "edit" ? openEdit(bookingCode) : openDispatch(bookingCode);
  });
  const startedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!roleResolved) return;
    if (search.draft !== undefined && !draftsHydrated) return;
    // A create's start waits for the customer list its checks read.
    if (
      mode === "new" &&
      search.draft === undefined &&
      start.customerId !== undefined &&
      customers.isPending
    )
      return;
    if (startedFor.current === query) return;
    startedFor.current = query;
    setEditor(null);
    openRoute().then((next) => {
      if (next) setEditor(next);
      else leaveTo(returnTo);
    });
  }, [
    customers.isPending,
    draftsHydrated,
    leaveTo,
    mode,
    query,
    returnTo,
    roleResolved,
    search.draft,
    start.customerId,
  ]);

  const formParams = useMemo<SaleBookingFormContextParams>(
    () => ({
      bookingNumber: bookingNumber(editor?.bookingId),
      lotNumbers: lotNumbers([...(editor?.lotIds ?? []), ...(editor?.lotId ? [editor.lotId] : [])]),
    }),
    [editor?.bookingId, editor?.lotId, editor?.lotIds]
  );
  const form = useSaleBookingFormContext(userId, formParams, editor !== null && !editor.dispatch);
  const dispatchContext = useSaleBookingDispatchContext(
    userId,
    bookingNumber(editor?.bookingId),
    editor !== null && editor.dispatch === true
  );
  const context = editor?.dispatch === true ? dispatchContext.data?.context : form.data?.context;
  const formBooking =
    (editor?.dispatch === true ? dispatchContext.data?.booking : form.data?.booking) ?? null;
  const formError = editor?.dispatch === true ? dispatchContext.error : form.error;
  const plainCreate = isPlainBookingCreate(mode, search.draft, start.lotId);
  const { loaded, loading } = bookingFormLoad(editor, context, formBooking, formError, plainCreate);
  const readReservedSlabIds =
    (editor?.dispatch === true
      ? dispatchContext.data?.reservedSlabIds
      : form.data?.reservedSlabIds) ?? [];
  const formKey = `bookings:${mode}:${bookingCode ?? ""}:${role}`;
  const { loadingLotCodes, merged, mergedContext, onLotsChange } = useBookingLotReads({
    booking: formParams.bookingNumber,
    context,
    enabled: editor !== null,
    formKey,
    reservedSlabIds: readReservedSlabIds,
    userId,
  });

  const cancelForm = useCallback(() => {
    // A new booking abandoned with no page to return to goes back to the inventory it came from.
    if (mode === "new" && search.from === undefined) {
      leaveBack(() => navigate(LOTS_PATH));
      return;
    }
    leaveTo(returnTo);
  }, [leaveBack, leaveTo, mode, navigate, returnTo, search.from]);

  const saveBooking = useCallback(
    async (draft: FactoryDraft) => {
      const editingId = editor?.bookingId ?? null;
      const expectedRevision = editingId
        ? (formBooking?.revision ?? editor?.revision ?? null)
        : null;
      // A create's key covers the whole draft, so a retry resends the same request.
      const requestId = editingId ? null : createRequestIdFor(JSON.stringify(draft));
      const result = await saveBookingCommand({
        draft,
        editingId,
        expectedRevision,
        ids: form.data?.writeIds,
        recordId: context?.edit?.target?.recordId,
        requestId,
      });
      if (!editingId) completeCreate();
      toast.add({
        title: result.pendingChange
          ? "Changes submitted for admin approval"
          : `${formatFactoryCode(result.selectedId)} saved`,
        type: "success",
      });
      leaveTo(returnTo, result.selectedId);
    },
    [
      completeCreate,
      context?.edit?.target?.recordId,
      createRequestIdFor,
      editor,
      form.data,
      formBooking?.revision,
      leaveTo,
      returnTo,
      saveBookingCommand,
    ]
  );

  const saveDispatch = useCallback(
    async (date: string, selectedIds: string[]) => {
      const bookingId = editor?.bookingId ?? null;
      if (!(bookingId && editor?.revision !== undefined)) {
        throw new Error("The original booking is no longer available. Your draft has been kept.");
      }
      const { revision } = editor;
      const ids = dispatchContext.data?.writeIds;
      const recordId = context?.edit?.target?.recordId;
      if (role === "admin") {
        await dispatchBookingCommand({
          bookingCode: bookingId,
          dispatchedOn: date,
          expectedRevision: revision,
          ids,
          recordId,
          requestId: dispatchRequestIdFor(
            `${bookingId}|${revision}|${date}|${selectedIds.join(",")}`
          ),
          selectedIds,
        });
        completeDispatch();
        toast.add({ title: "Dispatched · completed sale recorded in Sales", type: "success" });
        leaveTo(returnTo);
        return;
      }
      // An employee records the load for an administrator; the request carries no date because the load
      // is dated when it is approved.
      await requestDispatchCommand({
        bookingCode: bookingId,
        expectedRevision: revision,
        ids,
        recordId,
        requestId: dispatchRequestIdFor(`${bookingId}|${revision}|${selectedIds.join(",")}`),
        selectedIds,
      });
      completeDispatch();
      toast.add({ title: "Dispatch requested · awaiting admin approval", type: "success" });
      leaveTo(returnTo);
    },
    [
      completeDispatch,
      context?.edit?.target?.recordId,
      dispatchBookingCommand,
      dispatchContext.data,
      dispatchRequestIdFor,
      editor,
      leaveTo,
      returnTo,
      role,
      requestDispatchCommand,
    ]
  );

  const resumeOther = useCallback(
    (entry: FormDraftEntry) => advance(bookingDraftRoute(entry, search.from)),
    [advance, search.from]
  );

  return {
    cancelForm,
    customerRecords,
    // Keyed on the loaded state, so the draft provider and the form remount once the reads land. A
    // plain create is loaded from its first paint, so its reference read never remounts the form.
    draftKey: `bookings:${loaded ? "form" : "loading"}:${bookingCode ?? ""}:${role}:${editor?.recoveryId ?? ""}`,
    draftProps: {
      baseRevision: editor?.revision,
      bookingFacts: {
        ...(formBooking ? { booking: formBooking } : {}),
        ...(context?.nextReference ? { nextReference: context.nextReference } : {}),
        reservedSlabIds: [...(merged?.reserved ?? new Set<string>())],
      },
      // No draft is checked or written until the reads a draft rebases against have landed.
      enabled: loaded,
      onExit: cancelForm,
      onResume: resumeOther,
      records: merged?.records ?? formRecords(),
      recoveryId: editor?.recoveryId,
      section: editor?.dispatch ? ("dispatches" as const) : ("bookings" as const),
      sourceDraft: formBooking?.draft,
    },
    draftWorkspaceProps: { enabled: false, onResume: resumeOther, section: "bookings" as const },
    editor,
    form: {
      booking: formBooking,
      context: mergedContext,
      error: formError,
      // The customer a create opens with is the route's own, so the form mounts with it before the
      // route's customer check answers.
      initialCustomerId: editor?.customerId ?? start.customerId,
      loadingLotCodes,
      onLotsChange,
      reservedSlabIds: merged?.reserved ?? new Set<string>(),
    },
    formKey,
    loading,
    saveBooking,
    saveDispatch,
  };
}
