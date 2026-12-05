"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { toast } from "@/components/ui/toast";
import { BOOKINGS_PATH } from "@/constants/erp-navigation";
import { fetchSaleBookingDetail } from "@/fetchers/sale-booking-detail";
import { useBookingCommands } from "@/hooks/use-booking-commands";
import { useFormRouteExit } from "@/hooks/use-form-route-exit";
import { useRecordDelete } from "@/hooks/use-record-delete";
import { useRecordWorkspace } from "@/hooks/use-record-workspace";
import { useWorkspaceNavigation } from "@/hooks/use-workspace-navigation";
import type { FactoryRecord } from "@/lib/factory/data";
import { formRecords } from "@/lib/factory/form-context";
import type { AccessRole } from "@/lib/shell/access";
import { useFormDrafts } from "@/lib/stores/form-drafts";
import type { FormDraftEntry } from "@/lib/validations/form-drafts";
import { parseFormRouteSearch } from "@/lib/validations/form-route";
import { type WorkspaceEntry, workspaceEntrySchema } from "@/lib/validations/workspace-entry";
import { useBookingCustomers } from "@/queries/booking-customers/use-booking-customers";
import { saleBookingsKeys } from "@/queries/sale-bookings/keys";
import { useDeleteSaleBooking } from "@/queries/sale-bookings/use-delete-sale-booking";
import { useSaleBookingDetail } from "@/queries/sale-bookings/use-sale-booking-detail";
import type { SaleBookingDetail } from "@/types/sale-booking-detail";
import { bookingCode, bookingDraftRoute } from "@/utils/booking-form";
import { getFormRoutePath } from "@/utils/form-route";

const CHECK_FAILED = "The booking could not be checked. Try again.";
const DRAFT_UNAVAILABLE = "The saved draft is no longer available.";
const INVALID_LINK = "This workspace link is invalid.";

interface BookingsWorkspaceOptions {
  /** The customer picker is the route's own page: it shows over the list and returns on close. */
  picker: boolean;
}

/**
 * The bookings list. A create, an edit and a dispatch are routes, so the list only navigates to
 * them; the customer picker is the `/bookings/new` page, and a legacy `?action=` link is replaced
 * by its route on arrival.
 */
/** The route a legacy `?action=` entry names; null for an action this list does not open. */
function legacyEntryRoute(entry: WorkspaceEntry): string | null {
  if (entry.action === "new")
    return getFormRoutePath(BOOKINGS_PATH, { from: entry.from, mode: "new" });
  if (entry.action === "edit") {
    return getFormRoutePath(BOOKINGS_PATH, { from: entry.from, id: entry.id, mode: "edit" });
  }
  if (entry.action !== "booking") return null;
  const extra: Record<string, string> = { customerId: entry.customerId };
  if (entry.lotId !== undefined) extra.lotId = entry.lotId;
  return getFormRoutePath(BOOKINGS_PATH, { extra, from: entry.from, mode: "new" });
}

/** The route that resumes a legacy draft entry, or the list with a message when it is unavailable. */
function legacyDraftRoute(id: string, from: string | undefined, role: AccessRole): string {
  const draft = useFormDrafts.getState().entries.find((item) => item.id === id);
  const bookingDraft = draft?.section === "bookings" || draft?.section === "dispatches";
  if (draft && bookingDraft && draft.role === role) return bookingDraftRoute(draft, from);
  toast.add({ title: DRAFT_UNAVAILABLE, type: "error" });
  return BOOKINGS_PATH;
}

export function useBookingsWorkspace({ picker }: BookingsWorkspaceOptions) {
  const workspace = useRecordWorkspace("bookings");
  const queryClient = useQueryClient();
  const router = useRouter();
  const { isLoading, role, selectedId, setDetailsOpen, setSelectedId } = workspace;
  const { resolved: roleResolved } = useRole();
  const userId = useSessionUserId();
  const {
    cancelBooking: cancelBookingCommand,
    reviewBooking: reviewBookingCommand,
    reviewDispatchRequest: reviewDispatchCommand,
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
  const customerRecords = customers.data ?? [];
  const navigate = useWorkspaceNavigation();
  const query = useSearchParams().toString();
  const search = useMemo(() => parseFormRouteSearch("new", query), [query]);
  const { advance, leaveTo, returnTo } = useFormRouteExit({
    from: search.from,
    guard: picker,
    listPath: BOOKINGS_PATH,
    query,
    section: "bookings",
  });
  const draftsHydrated = useFormDrafts((state) => state.hasHydrated);
  // The details sheet and the workspace's review actions read the same booking; the sheet's own
  // read shares this key, and the row it needs carries the revision and the server id a write uses.
  const selectedBookingCode = workspace.detailsOpen && selectedId !== null ? selectedId : undefined;
  const selectedBooking = useSaleBookingDetail(userId, selectedBookingCode).data;

  const openForm = useCallback(
    () => navigate(getFormRoutePath(BOOKINGS_PATH, { mode: "new" })),
    [navigate]
  );
  const closeCustomer = useCallback(
    (open: boolean) => {
      if (!open) leaveTo(returnTo);
    },
    [leaveTo, returnTo]
  );
  const continueBooking = useCallback(
    (customerId: string) =>
      advance(
        getFormRoutePath(BOOKINGS_PATH, { extra: { customerId }, from: search.from, mode: "new" })
      ),
    [advance, search.from]
  );
  const closeDetails = useCallback(() => setDetailsOpen(false), [setDetailsOpen]);
  const openEdit = useCallback(
    (record: FactoryRecord) => {
      // An active booking is editable until a change or a dispatch waits for review
      // (`canEditBooking`); the edit route's own read checks the status again.
      if (record.status !== "Booked" && record.status !== "Partially dispatched") return;
      setDetailsOpen(false);
      navigate(getFormRoutePath(BOOKINGS_PATH, { id: record.id, mode: "edit" }));
    },
    [navigate, setDetailsOpen]
  );
  const editSelectedRecord = useCallback(() => {
    if (workspace.selectedRecord) openEdit(workspace.selectedRecord);
  }, [openEdit, workspace.selectedRecord]);
  const startDispatch = useCallback(
    async (record: FactoryRecord) => {
      // The detail read computes the readiness in SQL (`app_private.booking_dispatch_readiness`), so
      // the action needs no loaded booking list. The sheet has usually read it already.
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
          toast.add({ title: CHECK_FAILED, type: "error" });
          return;
        }
      } else {
        detail = cached;
      }
      if (!detail.readiness.canDispatch) return;
      setSelectedId(record.id);
      setDetailsOpen(false);
      navigate(getFormRoutePath(BOOKINGS_PATH, { id: record.id, mode: "dispatch" }));
    },
    [navigate, queryClient, setDetailsOpen, setSelectedId, userId]
  );
  const prepareDispatch = useCallback(async () => {
    if (workspace.selectedRecord) {
      await startDispatch(workspace.selectedRecord);
    }
  }, [startDispatch, workspace.selectedRecord]);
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
  const resumeDraft = useCallback(
    (entry: FormDraftEntry) => navigate(bookingDraftRoute(entry)),
    [navigate]
  );

  // A legacy `?action=` link opens the route it names, replacing this URL so Back skips it.
  useEffect(() => {
    if (!new URLSearchParams(query).has("action")) return;
    const parsed = workspaceEntrySchema.safeParse(Object.fromEntries(new URLSearchParams(query)));
    const replace = (target: string) => router.replace(target, { scroll: false });
    if (!parsed.success) {
      toast.add({ title: INVALID_LINK, type: "error" });
      replace(BOOKINGS_PATH);
      return;
    }
    const entry = parsed.data;
    if (entry.action === "resume") {
      if (draftsHydrated && roleResolved) replace(legacyDraftRoute(entry.id, entry.from, role));
      return;
    }
    const route = legacyEntryRoute(entry);
    if (route !== null) replace(route);
  }, [draftsHydrated, query, role, roleResolved, router]);

  return {
    ...workspace,
    cancelBooking,
    closeCustomer,
    closeDetails,
    continueBooking,
    customerOpen: picker,
    customerRecords,
    draftKey: "bookings:table",
    draftProps: {
      enabled: false,
      onExit: () => undefined,
      onResume: resumeDraft,
      records: formRecords(),
      section: "bookings" as const,
    },
    draftWorkspaceProps: { enabled: true, onResume: resumeDraft, section: "bookings" as const },
    editSelectedRecord,
    isLoading,
    openEdit,
    openForm,
    prepareDispatch,
    /** The row menu's and the sheet's delete: the confirm dialog and its request. */
    removal,
    reviewBooking,
    reviewDispatch,
    selectedBookingCode,
    startDispatch,
    view: "table" as const,
    withdrawDispatch,
  };
}
