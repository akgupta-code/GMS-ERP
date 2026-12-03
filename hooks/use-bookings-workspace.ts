"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { toast } from "@/components/ui/toast";
import { LOTS_PATH } from "@/constants/erp-navigation";
import { fetchLotDetail } from "@/fetchers/lot-detail";
import { fetchSaleBookingDetail } from "@/fetchers/sale-booking-detail";
import { fetchSaleBookingFormContext } from "@/fetchers/sale-booking-form-context";
import { useBookingCommands } from "@/hooks/use-booking-commands";
import { useCommandRequestId } from "@/hooks/use-command-request-id";
import { useMobileBackNavigation } from "@/hooks/use-mobile-back-navigation";
import { useRecordDelete } from "@/hooks/use-record-delete";
import { useRecordWorkspace } from "@/hooks/use-record-workspace";
import { useWorkspaceEntry } from "@/hooks/use-workspace-entry";
import { useWorkspaceNavigation, useWorkspaceReturn } from "@/hooks/use-workspace-navigation";
import { ApiError } from "@/lib/api-utils";
import type { FactoryRecord, RecordView } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import type { FactoryDraft } from "@/lib/factory/factory-operations";
import { formRecords } from "@/lib/factory/form-context";
import { isActiveBooking } from "@/lib/sales/booking-stock";
import { bookingLotRecords } from "@/lib/sales/sale-bookings";
import type { AccessRole } from "@/lib/shell/access";
import { useFormDrafts } from "@/lib/stores/form-drafts";
import type { FormDraftEntry } from "@/lib/validations/form-drafts";
import type { WorkspaceEntry } from "@/lib/validations/workspace-entry";
import type { WorkspaceReturn } from "@/lib/workspace-return";
import { useBookingCustomers } from "@/queries/booking-customers/use-booking-customers";
import { lotsKeys } from "@/queries/lots/keys";
import { saleBookingsKeys } from "@/queries/sale-bookings/keys";
import { useDeleteSaleBooking } from "@/queries/sale-bookings/use-delete-sale-booking";
import { useSaleBookingDetail } from "@/queries/sale-bookings/use-sale-booking-detail";
import { useSaleBookingDispatchContext } from "@/queries/sale-bookings/use-sale-booking-dispatch-context";
import { useSaleBookingFormContext } from "@/queries/sale-bookings/use-sale-booking-form-context";
import { useSaleBookingLotSlabs } from "@/queries/sale-bookings/use-sale-booking-lot-slabs";
import type { FactoryEditSource } from "@/types/factory-edit-record";
import type { FactoryFormContext } from "@/types/factory-form-context";
import type { SaleBookingDetail } from "@/types/sale-booking-detail";
import type { SaleBookingFormContext, SaleBookingFormContextParams } from "@/types/sale-bookings";

interface BookingEditor {
  /** The booking an edit or a dispatch works on, `BKG-n`; absent for a create. */
  bookingId?: string;
  customerId?: string;
  dispatch?: boolean;
  lotId?: string;
  /** The recovered draft's lots, so the context still names them. */
  lotIds?: string[];
  recoveryId?: string;
  /** The page the entry that opened this form came from; save, cancel and back return there. */
  returnTo?: WorkspaceReturn;
  revision?: number;
}

interface BookingsWorkspaceOptions {
  /** Inventory route the form returns to when a new booking is abandoned. */
  lotsPath?: string;
}

const BOOKING_CODE = /^#?BKG-(\d+)$/;
const LOT_CODE = /^#?LOT-(\d+)$/;
const LOT_PREFIX = "LOT-";

const INACTIVE_BOOKING = "The original booking is no longer active. Your draft has been kept.";

function bookingNumber(code: string | undefined): number | null {
  const match = code?.match(BOOKING_CODE);
  if (!match) return null;
  const number = Number(match[1]);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

function bookingCode(number: number): string {
  return `BKG-${number}`;
}

function lotNumbers(codes: readonly string[]): number[] {
  const numbers: number[] = [];
  for (const code of codes) {
    const match = code.match(LOT_CODE);
    const number = match ? Number(match[1]) : 0;
    if (Number.isSafeInteger(number) && number > 0) numbers.push(number);
  }
  return numbers;
}

type FormContextLoader = (params: SaleBookingFormContextParams) => Promise<SaleBookingFormContext>;

interface BookingLotReadsOptions {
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
function useBookingLotReads({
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

/**
 * Why a saved booking draft cannot resume here, or null when it can: `formDraftResumeError`'s
 * booking branch, over the booking form's own read instead of the provider's booking list.
 */
async function bookingDraftResumeError(
  entry: FormDraftEntry,
  load: FormContextLoader
): Promise<string | null> {
  if (!entry.sourceId) {
    return entry.section === "dispatches" ? "The original booking is missing." : null;
  }
  const number = bookingNumber(entry.sourceId);
  if (number === null) return INACTIVE_BOOKING;
  let context: SaleBookingFormContext;
  try {
    context = await load({
      bookingNumber: number,
      lotNumbers: lotNumbers(entry.draft.lotIds ?? []),
    });
  } catch (error) {
    // A booking deleted since the draft was saved reads as one that is no longer active.
    if (error instanceof ApiError && error.status === 404) return INACTIVE_BOOKING;
    throw error;
  }
  const { booking } = context;
  if (!(booking && isActiveBooking(booking))) return INACTIVE_BOOKING;
  if (booking.pendingChange) {
    return "This booking is awaiting approval. Resume this draft after the change is reviewed.";
  }
  if (booking.pendingDispatch) {
    return "This booking is awaiting a dispatch decision. Resume this draft after the request is resolved.";
  }
  if (booking.revision !== entry.baseRevision) {
    return "This booking changed after the draft was started. Your draft has been kept to avoid overwriting newer work.";
  }
  return null;
}

/**
 * The editor a saved draft reopens, or null when the draft belongs to another role or section.
 */
function draftEditor(draft: FormDraftEntry, role: AccessRole): BookingEditor | null {
  if ((draft.section !== "bookings" && draft.section !== "dispatches") || draft.role !== role) {
    return null;
  }
  return {
    bookingId: draft.sourceId,
    dispatch: draft.section === "dispatches",
    lotIds: draft.draft.lotIds ?? [],
    recoveryId: draft.id,
    revision: draft.baseRevision,
  };
}

/**
 * The form a route entry opens, from what the URL and the draft store already say, so the workspace
 * can paint it in place of its table before the entry is applied. Null when the entry opens no form
 * here: a new booking opens the customer picker over the table, and a missing draft falls back to it.
 */
function entryBookingForm(entry: WorkspaceEntry, role: AccessRole): BookingEditor | null {
  if (entry.action === "booking") {
    return { customerId: entry.customerId, lotId: entry.lotId };
  }
  if (entry.action === "edit") return { bookingId: entry.id };
  if (entry.action !== "resume") return null;
  const draft = useFormDrafts.getState().entries.find((item) => item.id === entry.id);
  return draft === undefined ? null : draftEditor(draft, role);
}

/**
 * A create whose own read has not answered yet. It paints with a blank reference; a recovered create
 * waits, because its draft comes from storage and the read rebases and checks it.
 */
function isAwaitingCreateContext(
  context: FactoryFormContext | undefined,
  editor: BookingEditor | null
): boolean {
  return (
    context === undefined &&
    editor !== null &&
    editor.bookingId === undefined &&
    editor.dispatch !== true &&
    editor.recoveryId === undefined
  );
}

/** A create keeps its draft provider from its first paint; a recovered or edited draft waits. */
function isDraftProviderEnabled(
  view: RecordView,
  context: FactoryFormContext | undefined,
  awaitingCreateContext: boolean
): boolean {
  return view !== "table" && (context !== undefined || awaitingCreateContext);
}

export function useBookingsWorkspace({ lotsPath = LOTS_PATH }: BookingsWorkspaceOptions = {}) {
  const workspace = useRecordWorkspace("bookings");
  const queryClient = useQueryClient();
  const { isLoading, role, selectedId, setDetailsOpen, setSelectedId } = workspace;
  const userId = useSessionUserId();
  const {
    cancelBooking: cancelBookingCommand,
    dispatchBooking: dispatchBookingCommand,
    requestDispatchBooking: requestDispatchCommand,
    reviewBooking: reviewBookingCommand,
    reviewDispatchRequest: reviewDispatchCommand,
    saveBooking: saveBookingCommand,
    withdrawDispatchRequest: withdrawDispatchCommand,
  } = useBookingCommands();
  const deleteBooking = useDeleteSaleBooking(userId);
  // A delete releases the booking's reservations; the details sheet that showed it closes with it.
  const removal = useRecordDelete({
    onDeleted: () => {
      setDetailsOpen(false);
      setSelectedId(null);
    },
    remove: async (record) => {
      const target = record.rowData?.target;
      if (!target) {
        throw new Error("This record cannot be deleted from here.");
      }
      await deleteBooking.mutateAsync({
        bookingCode: record.id,
        bookingId: target.id,
        revision: target.version,
      });
    },
  });
  const customers = useBookingCustomers(userId);
  const { data: customerRecords = [] } = customers;
  const { complete: completeCreate, requestIdFor: createRequestIdFor } = useCommandRequestId();
  const { complete: completeDispatch, requestIdFor: dispatchRequestIdFor } = useCommandRequestId();
  const navigate = useWorkspaceNavigation();
  // The details sheet and the workspace's review actions read the same booking; the sheet's own
  // read shares this key, and the row it needs carries the revision and the server id a write uses.
  const selectedBookingCode = workspace.detailsOpen && selectedId !== null ? selectedId : undefined;
  const selectedBooking = useSaleBookingDetail(userId, selectedBookingCode).data;
  const [editor, setEditor] = useState<BookingEditor | null>(null);
  const [customerOpen, setCustomerOpen] = useState(false);
  const { dismiss: dismissEntry, entry: routeEntry, returnTo: routeReturn } = useWorkspaceEntry();
  const leaveForm = useWorkspaceReturn();
  // The customer picker a new-booking entry opens returns to its origin until a customer continues.
  const [pickerReturn, setPickerReturn] = useState<WorkspaceReturn | null>(null);
  // The form the route's entry opens stands in for the table until the entry is applied, so a link
  // that opens a form never paints the list or fires its reads first.
  const entryForm = useMemo(
    () => (routeEntry === null ? null : entryBookingForm(routeEntry, role)),
    [routeEntry, role]
  );
  let view: RecordView = "table";
  const formEditor = editor ?? entryForm;
  if (formEditor) view = formEditor.bookingId ? "edit" : "form";
  const formKey = `bookings:${editor?.dispatch ? "dispatch" : view}:${selectedId}:${role}`;
  // The edit reads its own bounded context; the dispatch form has its own read. The create context
  // carries the recovered draft's lots; the picker pages the rest.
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
  const awaitingCreateContext = isAwaitingCreateContext(context, editor);
  const readReservedSlabIds =
    (editor?.dispatch === true
      ? dispatchContext.data?.reservedSlabIds
      : form.data?.reservedSlabIds) ?? [];
  const { loadingLotCodes, merged, mergedContext, onLotsChange } = useBookingLotReads({
    booking: formParams.bookingNumber,
    context,
    enabled: editor !== null,
    formKey,
    reservedSlabIds: readReservedSlabIds,
    userId,
  });
  const loadFormContext = useCallback<FormContextLoader>(
    (params) =>
      queryClient.fetchQuery({
        queryFn: ({ signal }) => fetchSaleBookingFormContext(userId, params, signal),
        queryKey: saleBookingsKeys.formContext(userId, params),
      }),
    [queryClient, userId]
  );
  /**
   * The booking's edit read, from the booking form's own context: the resume check compares the
   * saved booking, and a save addresses the server row it returns. A booking opens straight from
   * its own form, so `load` has nothing to answer.
   */
  const editSource = useMemo<FactoryEditSource>(
    () => ({
      load: () => Promise.resolve(null),
      resumeError: (entry) => bookingDraftResumeError(entry, loadFormContext),
    }),
    [loadFormContext]
  );
  const openForm = useCallback(() => setCustomerOpen(true), []);
  const closeDetails = useCallback(() => setDetailsOpen(false), [setDetailsOpen]);
  const continueBooking = useCallback(
    (customerId: string) => {
      setCustomerOpen(false);
      setSelectedId(null);
      setDetailsOpen(false);
      setEditor({ customerId, ...(pickerReturn === null ? {} : { returnTo: pickerReturn }) });
      setPickerReturn(null);
    },
    [pickerReturn, setDetailsOpen, setSelectedId]
  );
  const closeCustomer = useCallback(
    (open: boolean) => {
      setCustomerOpen(open);
      if (open || pickerReturn === null) return;
      setPickerReturn(null);
      leaveForm(pickerReturn);
    },
    [leaveForm, pickerReturn]
  );
  const formReturn = editor?.returnTo;
  const cancelForm = useCallback(() => {
    const returnToInventory = editor && !editor.bookingId && !editor.dispatch;
    setEditor(null);
    if (formReturn) leaveForm(formReturn);
    else if (returnToInventory) navigate(lotsPath);
  }, [editor, formReturn, leaveForm, lotsPath, navigate]);
  const openEdit = useCallback(
    (record: FactoryRecord) => {
      // An active booking is editable until a change or a dispatch waits for review
      // (`canEditBooking`); the server refuses the rest.
      if (record.status !== "Booked" && record.status !== "Partially dispatched") return;
      setSelectedId(record.id);
      setDetailsOpen(false);
      setEditor({ bookingId: record.id });
    },
    [setDetailsOpen, setSelectedId]
  );
  const editSelectedRecord = useCallback(() => {
    if (workspace.selectedRecord) openEdit(workspace.selectedRecord);
  }, [openEdit, workspace.selectedRecord]);
  /** A route entry's edit: the booking's own read answers the status check `openEdit` makes on a row. */
  const openEditBooking = useCallback(
    async (code: string, returnTo?: WorkspaceReturn) => {
      let detail: SaleBookingDetail;
      try {
        detail = await queryClient.fetchQuery({
          queryFn: ({ signal }) => fetchSaleBookingDetail(userId, code, signal),
          queryKey: saleBookingsKeys.detail(userId, code),
        });
      } catch {
        toast.add({ title: "The booking could not be checked. Try again.", type: "error" });
        return;
      }
      if (detail.status !== "Booked" && detail.status !== "Partially dispatched") return;
      setSelectedId(code);
      setDetailsOpen(false);
      setEditor({ bookingId: code, ...(returnTo === undefined ? {} : { returnTo }) });
    },
    [queryClient, setDetailsOpen, setSelectedId, userId]
  );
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
      setSelectedId(result.selectedId);
      setEditor(null);
      toast.add({
        title: result.pendingChange
          ? "Changes submitted for admin approval"
          : `${formatFactoryCode(result.selectedId)} saved`,
        type: "success",
      });
      if (formReturn) leaveForm(formReturn);
    },
    [
      completeCreate,
      context?.edit?.target?.recordId,
      createRequestIdFor,
      editor,
      form.data,
      formBooking?.revision,
      formReturn,
      leaveForm,
      saveBookingCommand,
      setSelectedId,
    ]
  );
  const startDispatch = useCallback(
    async (record: FactoryRecord) => {
      // The detail read computes the readiness in SQL (`app_private.booking_dispatch_readiness`), so
      // the action needs no loaded booking list. The sheet has usually read it already, and its rows
      // warm the sheet.
      const key = saleBookingsKeys.detail(userId, record.id);
      const cached = queryClient.getQueryData<SaleBookingDetail>(key);
      let detail: SaleBookingDetail;
      if (cached === undefined) {
        try {
          detail = await queryClient.fetchQuery({
            queryFn: ({ signal }) => fetchSaleBookingDetail(userId, record.id, signal),
            queryKey: key,
          });
        } catch {
          toast.add({ title: "The booking could not be checked. Try again.", type: "error" });
          return;
        }
      } else {
        detail = cached;
      }
      if (!detail.readiness.canDispatch) return;
      setSelectedId(record.id);
      setDetailsOpen(false);
      setEditor({ bookingId: record.id, dispatch: true, revision: detail.revision });
    },
    [queryClient, setDetailsOpen, setSelectedId, userId]
  );
  const prepareDispatch = useCallback(async () => {
    if (workspace.selectedRecord) {
      await startDispatch(workspace.selectedRecord);
    }
  }, [startDispatch, workspace.selectedRecord]);
  const saveDispatch = useCallback(
    async (date: string, selectedIds: string[]) => {
      const bookingId = editor?.bookingId ?? null;
      if (!(bookingId && editor?.revision !== undefined)) {
        throw new Error("The original booking is no longer available. Your draft has been kept.");
      }
      const { revision } = editor;
      const dispatchReturn = editor.returnTo;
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
        setEditor(null);
        toast.add({ title: "Dispatched · completed sale recorded in Sales", type: "success" });
        if (dispatchReturn) leaveForm(dispatchReturn);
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
      setEditor(null);
      toast.add({ title: "Dispatch requested · awaiting admin approval", type: "success" });
      if (dispatchReturn) leaveForm(dispatchReturn);
    },
    [
      completeDispatch,
      context?.edit?.target?.recordId,
      dispatchBookingCommand,
      dispatchContext.data,
      dispatchRequestIdFor,
      editor,
      leaveForm,
      role,
      requestDispatchCommand,
    ]
  );
  const cancelBooking = useCallback(async () => {
    if (!selectedBooking) return;
    await cancelBookingCommand({
      bookingCode: bookingCode(selectedBooking.bookingNumber),
      expectedRevision: selectedBooking.revision,
      recordId: selectedBooking.bookingId,
    });
    setDetailsOpen(false);
    toast.add({ title: "Booking cancelled · remaining reserved slabs released", type: "success" });
  }, [cancelBookingCommand, selectedBooking, setDetailsOpen]);
  const reviewBooking = useCallback(
    async (approve: boolean) => {
      if (!selectedBooking) return;
      await reviewBookingCommand({
        approve,
        bookingCode: bookingCode(selectedBooking.bookingNumber),
        expectedRevision: selectedBooking.revision,
        recordId: selectedBooking.bookingId,
      });
      toast.add({
        title: approve
          ? "Loading changes approved"
          : "Loading changes rejected · original booking retained",
        type: "success",
      });
    },
    [reviewBookingCommand, selectedBooking]
  );
  const reviewDispatch = useCallback(
    async (approve: boolean) => {
      if (!selectedBooking) return;
      await reviewDispatchCommand({
        approve,
        bookingCode: bookingCode(selectedBooking.bookingNumber),
        expectedRevision: selectedBooking.revision,
        recordId: selectedBooking.bookingId,
      });
      toast.add({
        title: approve
          ? "Dispatch approved · completed sale recorded in Sales"
          : "Dispatch request rejected · booking retained",
        type: "success",
      });
    },
    [reviewDispatchCommand, selectedBooking]
  );
  const withdrawDispatch = useCallback(async () => {
    if (!selectedBooking) return;
    await withdrawDispatchCommand({
      bookingCode: bookingCode(selectedBooking.bookingNumber),
      expectedRevision: selectedBooking.revision,
      recordId: selectedBooking.bookingId,
    });
    toast.add({ title: "Dispatch request withdrawn · slabs stay reserved", type: "success" });
  }, [selectedBooking, withdrawDispatchCommand]);
  const resumeFormDraft = useCallback(
    async (draft: FormDraftEntry, returnTo?: WorkspaceReturn) => {
      const next = draftEditor(draft, role);
      if (next === null) return;
      let message: string | null;
      try {
        message = await editSource.resumeError(draft);
      } catch {
        message = "The booking could not be checked. Try again.";
      }
      if (message) {
        toast.add({ title: message, type: "error" });
        return;
      }
      setSelectedId(next.bookingId ?? null);
      setDetailsOpen(false);
      setEditor(returnTo === undefined ? next : { ...next, returnTo });
    },
    [editSource, role, setDetailsOpen, setSelectedId]
  );
  const startBooking = useCallback(
    async (customerId: string, lotId?: string, returnTo?: WorkspaceReturn) => {
      const customer = customerRecords.find((item) => item.customerId === customerId);
      if (!customer) {
        toast.add({
          title: "The customer or available lot is no longer available.",
          type: "error",
        });
        return;
      }
      if (lotId !== undefined) {
        // Start measurement offers a lot that still has an unreserved member (`Available`), which
        // the lot's read reports as its available slab count.
        let available = false;
        try {
          const lot = await queryClient.fetchQuery({
            queryFn: ({ signal }) => fetchLotDetail(userId, lotId, signal),
            queryKey: lotsKeys.detail(userId, lotId),
          });
          available = lot.availableSlabs > 0;
        } catch {
          available = false;
        }
        if (!available) {
          toast.add({
            title: "The customer or available lot is no longer available.",
            type: "error",
          });
          return;
        }
      }
      setSelectedId(null);
      setDetailsOpen(false);
      setEditor({
        customerId,
        lotId,
        ...(returnTo === undefined ? {} : { returnTo }),
      });
    },
    [customerRecords, queryClient, setDetailsOpen, setSelectedId, userId]
  );
  const handleEntry = useEffectEvent(
    async (pending: WorkspaceEntry, returnTo: WorkspaceReturn | null) => {
      const origin = returnTo ?? undefined;
      if (pending.action === "new") {
        setPickerReturn(returnTo);
        openForm();
        return;
      }
      if (pending.action === "booking") {
        await startBooking(pending.customerId, pending.lotId, origin);
        return;
      }
      if (pending.action === "edit") {
        await openEditBooking(pending.id, origin);
        return;
      }
      if (pending.action === "resume") {
        const draft = useFormDrafts.getState().entries.find((item) => item.id === pending.id);
        if (draft) await resumeFormDraft(draft, origin);
        else toast.add({ title: "The saved draft is no longer available.", type: "error" });
      }
      // No page holds the whole list any more, so a details link has nothing to resolve itself from.
    }
  );
  const applyingEntry = useRef(false);
  useEffect(() => {
    // Root records load after the URL arrives, so an entry waits for them; a booking entry also
    // waits for the customer lookup its start check reads, so it is not refused while that is out.
    if (!routeEntry || isLoading || applyingEntry.current) return;
    if (routeEntry.action === "booking" && customers.isPending) return;
    applyingEntry.current = true;
    const release = () => {
      applyingEntry.current = false;
      dismissEntry();
    };
    handleEntry(routeEntry, routeReturn).then(release, release);
  }, [customers.isPending, dismissEntry, isLoading, routeEntry, routeReturn]);
  useMobileBackNavigation(view !== "table", cancelForm);
  const reservedSlabIds = merged?.reserved ?? new Set<string>();
  return {
    ...workspace,
    /** A create whose own read has not answered yet: the form paints with a blank reference. */
    awaitingCreateContext,
    cancelBooking,
    cancelForm,
    /** The customer picker's lookup, the same read the provider serves. */
    closeCustomer,
    closeDetails,
    continueBooking,
    customerOpen,
    customerRecords,
    draftKey: `bookings:${view}:${selectedId}:${role}:${editor?.recoveryId}`,
    draftProps: {
      baseRevision: editor?.revision,
      bookingFacts: {
        ...(formBooking ? { booking: formBooking } : {}),
        ...(context?.nextReference ? { nextReference: context.nextReference } : {}),
        reservedSlabIds: [...reservedSlabIds],
      },
      // A create keeps its draft provider from its first paint, so the read landing does not remount
      // the form; a recovered or edited draft waits for the read it rebases and checks against.
      enabled: isDraftProviderEnabled(view, context, awaitingCreateContext),
      onExit: cancelForm,
      onResume: resumeFormDraft,
      records: merged?.records ?? formRecords(),
      recoveryId: editor?.recoveryId,
      section: editor?.dispatch ? ("dispatches" as const) : ("bookings" as const),
      sourceDraft: formBooking?.draft,
    },
    draftWorkspaceProps: {
      enabled: view === "table",
      onResume: resumeFormDraft,
      section: "bookings" as const,
    },
    editor,
    editSelectedRecord,
    /** The form a pending route entry opens; the workspace paints it instead of its table. */
    entryForm,
    /** The form's small read; `context` is undefined until it answers. */
    form: {
      booking: formBooking,
      context: mergedContext,
      error: formError,
      loadingLotCodes,
      onLotsChange,
      reservedSlabIds,
    },
    formKey,
    openEdit,
    openForm,
    prepareDispatch,
    /** The row menu's and the sheet's delete: the confirm dialog and its request. */
    removal,
    reviewBooking,
    reviewDispatch,
    saveBooking,
    saveDispatch,
    /** The booking the open details sheet reads, `BKG-n`. */
    selectedBookingCode,
    startDispatch,
    view,
    withdrawDispatch,
  };
}
