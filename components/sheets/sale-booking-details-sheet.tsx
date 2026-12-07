"use client";

import { BanIcon, MoreHorizontalIcon, PencilIcon, TruckIcon } from "lucide-react";
import { type KeyboardEvent, type ReactNode, type RefObject, useCallback, useState } from "react";
import { CancelSaleBookingDialog } from "@/components/modals/cancel-sale-booking-dialog";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { RecordDetailFields } from "@/components/shared/record-detail-fields";
import { RecordStatusBadge } from "@/components/shared/record-status-badge";
import { SlabReferenceList } from "@/components/shared/slab-reference-list";
import { SummaryValues } from "@/components/shared/summary-values";
import { BackDismissibleSheetContent } from "@/components/sheets/shared/back-dismissible-sheet";
import { DetailFooter } from "@/components/sheets/shared/detail-footer";
import {
  DetailNotes,
  type DetailRow,
  DetailRows,
  DetailValue,
} from "@/components/sheets/shared/detail-view";
import { BookingChangeTable } from "@/components/tables/booking-change-table";
import { BookingDispatchHistoryTable } from "@/components/tables/booking-dispatch-history-table";
import {
  type BookingLotTotalRow,
  BookingLotTotalsView,
} from "@/components/tables/booking-lot-totals-table";
import { BookingMeasurementReadTable } from "@/components/tables/booking-measurement-read-table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FieldError } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useRecordDetailView } from "@/hooks/use-record-detail-view";
import type { FactoryRecord } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal, formatSaleAllowance } from "@/lib/factory/factory-operations";
import { recordDetailPreview, resolveRecordRowFlags } from "@/lib/factory/record-rows";
import {
  SALE_BOOKING_DETAIL_SKELETON,
  type SaleBookingDetailView,
  saleBookingDetailView,
} from "@/lib/factory/sale-booking-detail-view";
import { type AccessRole, canDeleteRecord } from "@/lib/shell/access";
import { useSaleBookingDetail } from "@/queries/sale-bookings/use-sale-booking-detail";
import type { RecordDetailsInput } from "@/types/record-details";
import type {
  SaleBookingDetailChange,
  SaleBookingDetailLot,
  SaleBookingDetailPendingDispatch,
  SaleBookingDetailSummary,
} from "@/types/sale-booking-detail";
import { formatDisplayDate, formatDisplayDateTime } from "@/utils/format-date";
import { formatAmount } from "@/utils/format-money";

/** A booking is active while it can still dispatch; the sheet's actions follow the same rule. */
function isActiveStatus(status: string): boolean {
  return status === "Booked" || status === "Partially dispatched";
}

/** A row count as the sheet prints it; `undefined` waits for the detail read's count. */
function countText(value: number | undefined): string | undefined {
  return value === undefined ? undefined : String(value);
}

/** The lot table's rows from a draft's server figures. */
function lotRows(lots: readonly SaleBookingDetailLot[]): BookingLotTotalRow[] {
  return lots.map((lot) => ({
    billedSqft: lot.billedSqft,
    lotId: `LOT-${lot.lotNumber}`,
    lotName: lot.lotName,
    prices: lot.prices,
    revenue: lot.revenue,
    slabCount: lot.slabCount,
  }));
}

/** `getBookingRecordSummary`'s rows for a draft, without the lot labels the sheet omits. */
function summaryRows(summary: SaleBookingDetailSummary, showPricing: boolean): [string, string][] {
  return [
    ["Total slabs", String(summary.slabCount)],
    ["Actual sq. ft.", decimal(summary.actualSqft)],
    ["Billed sq. ft.", decimal(summary.billedSqft)],
    ["Chargeable sq. ft.", decimal(summary.chargeableSqft)],
    ["Allowance", formatSaleAllowance(summary.allowance)],
    ...(showPricing
      ? ([
          [
            "Avg. selling price",
            summary.priced ? formatAmount(summary.averageRate ?? 0) : "Pending pricing",
          ],
          ["Sale value", summary.priced ? formatAmount(summary.saleValue ?? 0) : "Pending pricing"],
        ] as [string, string][])
      : []),
  ];
}

/** The sheet title: the booking reference and its customer, empty while neither is known. */
function bookingLabelOf(view: SaleBookingDetailView): string {
  if (view.reference === undefined) {
    return "";
  }
  return [formatFactoryCode(view.reference), view.customerName].filter(Boolean).join(" · ");
}

const PENDING_SECTION_ROWS = ["pending-1", "pending-2", "pending-3"];

/** The skeleton rows a section paints until the detail read fills its table. */
function PendingTableRows() {
  return (
    <ul className="flex flex-col divide-y divide-border border text-xs">
      {PENDING_SECTION_ROWS.map((key) => (
        <li className="flex items-center justify-between gap-4 px-3 py-3" key={key}>
          <Skeleton aria-hidden="true" className="h-4 w-28" />
          <Skeleton aria-hidden="true" className="h-4 w-16" />
        </li>
      ))}
    </ul>
  );
}

interface BookingChangeReviewProps {
  change: SaleBookingDetailChange;
  onReview?: (approve: boolean) => void | Promise<void>;
  showPricing: boolean;
}

function BookingChangeReview({ change, onReview, showPricing }: BookingChangeReviewProps) {
  const approve = useCallback(() => onReview?.(true), [onReview]);
  const reject = useCallback(() => onReview?.(false), [onReview]);
  const currentSummary = new Map(summaryRows(change.current, showPricing));
  const proposedSummary = summaryRows(change.proposed, showPricing);
  const changes: [string, string, string][] = [
    ["Customer", change.customerNameCurrent, change.customerName],
    ["Booking date", formatDisplayDate(change.bookedOnCurrent), formatDisplayDate(change.bookedOn)],
    ...proposedSummary.map(([label, value]): [string, string, string] => [
      label,
      currentSummary.get(label) ?? "—",
      value,
    ]),
    ...(showPricing
      ? change.repriced.map((rate): [string, string, string] => [
          `Agreed rate / sq. ft. · ${formatFactoryCode(`LOT-${rate.lotNumber}`)}${
            rate.lotName ? ` · ${rate.lotName}` : ""
          }`,
          rate.currentRate ? formatAmount(Number(rate.currentRate)) : "Pending pricing",
          rate.proposedRate ? formatAmount(Number(rate.proposedRate)) : "Pending pricing",
        ])
      : []),
    ["Notes", change.notesCurrent || "—", change.notes || "—"],
  ];
  return (
    <section aria-label="Pending loading changes" className="flex min-w-0 flex-col gap-4">
      <Alert>
        <AlertTitle>Loading changes await admin approval</AlertTitle>
        <AlertDescription>
          The saved booking remains unchanged until approval. Dispatch is blocked. Existing and
          newly requested slabs stay reserved. Other slabs in those lots remain available.
        </AlertDescription>
      </Alert>
      <h4 className="font-semibold text-sm">Changes to review</h4>
      <BookingChangeTable rows={changes.filter(([, before, after]) => before !== after)} />
      <SummaryValues
        rows={[
          ["Added slabs", String(change.added.length)],
          ["Removed slabs", String(change.removed.length)],
          ...(change.remeasured.length > 0
            ? [["Changed measurements", String(change.remeasured.length)] as const]
            : []),
        ]}
      />
      {change.added.length > 0 ? (
        <SlabReferenceList ids={change.added} label="Added slab UINs" />
      ) : null}
      {change.removed.length > 0 ? (
        <SlabReferenceList ids={change.removed} label="Removed slab UINs" />
      ) : null}
      {change.remeasured.length > 0 ? (
        <SlabReferenceList ids={change.remeasured} label="Remeasured slab UINs" />
      ) : null}
      <details className="text-xs">
        <summary className="cursor-pointer py-2 font-semibold outline-offset-4 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring">
          Review proposed dimensions and notes
        </summary>
        <BookingLotTotalsView rows={lotRows(change.lots)} showPricing={showPricing} />
        <DetailRows rows={proposedSummary} />
        <BookingMeasurementReadTable rows={change.rows} />
        <p className="whitespace-pre-wrap py-3">{change.notes || "No notes"}</p>
      </details>
      {showPricing === true && onReview !== undefined && (
        <div className="flex flex-wrap gap-2">
          <Button onClick={approve} size="sm" type="button">
            Approve changes
          </Button>
          <Button onClick={reject} size="sm" type="button" variant="outline">
            Reject changes
          </Button>
        </div>
      )}
    </section>
  );
}

interface BookingDispatchReviewProps {
  onReview?: (approve: boolean) => void | Promise<void>;
  onWithdraw?: () => void | Promise<void>;
  pending: SaleBookingDetailPendingDispatch;
  showPricing: boolean;
}

function BookingDispatchReview({
  onReview,
  onWithdraw,
  pending,
  showPricing,
}: BookingDispatchReviewProps) {
  const approve = useCallback(() => onReview?.(true), [onReview]);
  const reject = useCallback(() => onReview?.(false), [onReview]);
  const summary = summaryRows(pending.summary, showPricing);
  const canWithdraw = pending.requestedByMe || showPricing;
  const showActions =
    (showPricing === true && onReview !== undefined) || (canWithdraw && onWithdraw !== undefined);
  return (
    <section aria-label="Pending dispatch request" className="flex min-w-0 flex-col gap-4">
      <h4 className="font-semibold text-sm">Dispatch request</h4>
      <DetailRows rows={[["Requested", formatDisplayDateTime(pending.requestedAt)], ...summary]} />
      <BookingLotTotalsView rows={lotRows(pending.lots)} showPricing={showPricing} />
      <details className="text-xs">
        <summary className="cursor-pointer py-2 font-semibold outline-offset-4 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring">
          Requested measurements
        </summary>
        <BookingMeasurementReadTable rows={pending.rows} />
      </details>
      {showActions ? (
        <div className="flex flex-wrap gap-2">
          {showPricing === true && onReview !== undefined ? (
            <>
              <Button onClick={approve} size="sm" type="button">
                Approve dispatch
              </Button>
              <Button onClick={reject} size="sm" type="button" variant="outline">
                Reject request
              </Button>
            </>
          ) : null}
          {canWithdraw && onWithdraw !== undefined ? (
            <Button onClick={onWithdraw} size="sm" type="button" variant="outline">
              Withdraw request
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

interface SaleBookingDetailsSheetProps
  extends Omit<RecordDetailsInput, "onEdit" | "onMoveSlabs" | "onStartMeasurement" | "section"> {
  extraActions?: ReactNode;
  onCancelBooking?: () => void | Promise<void>;
  onClose?: () => void;
  onDelete?: (record: FactoryRecord) => void;
  onDispatch?: () => void;
  onEdit?: () => void;
  onManageBooking?: () => void;
  onReview?: (approve: boolean) => void | Promise<void>;
  onReviewDispatch?: (approve: boolean) => void | Promise<void>;
  onWithdrawDispatch?: () => void | Promise<void>;
  readOnly?: boolean;
  /** The control that opened the sheet; focus returns to it when the sheet closes. */
  returnFocus?: RefObject<HTMLElement | null>;
  workspace?: "bookings" | "dispatches";
}

interface BookingOverviewProps {
  view: SaleBookingDetailView;
  workspace: "bookings" | "dispatches";
}

function BookingOverview({ view, workspace }: BookingOverviewProps) {
  const rows: DetailRow[] = [
    ...(workspace === "dispatches"
      ? ([["Dispatch readiness", view.readinessLabel]] as DetailRow[])
      : []),
    ["Customer", view.customerName],
    ["Booked on", view.bookedOn],
    ["Allowance", view.allowance],
  ];
  return (
    <section aria-label="Booking details">
      <h4 className="font-semibold text-sm">Booking</h4>
      <DetailRows rows={rows} />
    </section>
  );
}

interface BookingRemainingSelectionProps {
  showPricing: boolean;
  view: SaleBookingDetailView;
}

function BookingRemainingSelection({ showPricing, view }: BookingRemainingSelectionProps) {
  if (!view.releasedSlabs) return null;
  const cancelled = view.status === "Cancelled";
  return (
    <>
      <section className="flex flex-col gap-3">
        <h4 className="font-semibold text-sm">
          {cancelled ? "Released selection" : "Remaining selection"}
        </h4>
        {view.remaining === undefined ? (
          <PendingTableRows />
        ) : (
          <BookingLotTotalsView rows={lotRows(view.remaining.lots)} showPricing={showPricing} />
        )}
      </section>
      {view.remaining === undefined ? null : (
        <details className="text-xs">
          <summary className="cursor-pointer py-2 font-semibold outline-offset-4 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring">
            {cancelled ? "Released measurements" : "Remaining measurement sheet"}
          </summary>
          <BookingMeasurementReadTable rows={view.remaining.rows} />
        </details>
      )}
    </>
  );
}

interface BookingPendingDispatchProps {
  onReview?: (approve: boolean) => void | Promise<void>;
  onWithdraw?: () => void | Promise<void>;
  showPricing: boolean;
  view: SaleBookingDetailView;
}

function BookingPendingDispatch({
  onReview,
  onWithdraw,
  showPricing,
  view,
}: BookingPendingDispatchProps) {
  if (view.hasPendingDispatch !== true) return null;
  if (view.pendingDispatch === undefined) {
    return (
      <section aria-label="Pending dispatch request" className="flex min-w-0 flex-col gap-4">
        <h4 className="font-semibold text-sm">Dispatch request</h4>
        <PendingTableRows />
      </section>
    );
  }
  if (view.pendingDispatch === null) return null;
  return (
    <BookingDispatchReview
      onReview={onReview}
      onWithdraw={onWithdraw}
      pending={view.pendingDispatch}
      showPricing={showPricing}
    />
  );
}

interface BookingDetailsActionsProps {
  extraActions?: ReactNode;
  onCancel?: () => void;
  onDelete?: () => void;
  onDispatch?: () => void;
  onEdit?: () => void;
  onManageBooking?: () => void;
  view: SaleBookingDetailView;
}

interface BookingMoreMenuProps {
  canEdit: boolean;
  onCancel?: () => void;
  onEdit?: () => void;
  onManageBooking?: () => void;
  reference: string;
  view: SaleBookingDetailView;
}

/** The sheet's More menu: manage, edit the remaining selection and cancel, as the booking allows. */
function BookingMoreMenu({
  canEdit,
  onCancel,
  onEdit,
  onManageBooking,
  reference,
  view,
}: BookingMoreMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={`More actions for ${formatFactoryCode(reference)}`}
            className="erp-details-menu-action"
            size="icon-sm"
            variant="outline"
          />
        }
      >
        <MoreHorizontalIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="erp-mobile-menu w-max min-w-56 max-w-[calc(100vw-2rem)] p-1"
        side="top"
      >
        <DropdownMenuGroup>
          {onManageBooking ? (
            <DropdownMenuItem onClick={onManageBooking}>
              <PencilIcon aria-hidden="true" />
              Manage sale booking
            </DropdownMenuItem>
          ) : null}
          {canEdit && onEdit ? (
            <DropdownMenuItem className="whitespace-nowrap" onClick={onEdit}>
              <PencilIcon aria-hidden="true" />
              Edit remaining booking
            </DropdownMenuItem>
          ) : null}
          {onCancel === undefined ? null : (
            <DropdownMenuItem
              className="whitespace-nowrap"
              onClick={onCancel}
              variant="destructive"
            >
              <BanIcon aria-hidden="true" />
              {view.dispatchCount ? "Cancel remaining booking" : "Cancel booking"}
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function BookingDetailsActions({
  extraActions,
  onCancel,
  onDelete,
  onDispatch,
  onEdit,
  onManageBooking,
  view,
}: BookingDetailsActionsProps) {
  const { reference, revision, status } = view;
  // The actions address a saved revision and its pending flags, which only the detail read
  // carries: until it lands they stay out, exactly as they do today with no detail.
  if (!(reference && status) || revision === undefined) return null;
  // A cancelled booking keeps only its delete: the edit, dispatch and cancel actions need an active booking.
  const active = isActiveStatus(status);
  const canDispatch = active && view.canDispatch === true && onDispatch !== undefined;
  const canEdit =
    active &&
    onEdit !== undefined &&
    !(onManageBooking || view.pendingChange || view.hasPendingDispatch);
  const hasSecondaryActions =
    active && (canEdit || onCancel !== undefined || onManageBooking !== undefined);
  const canDelete = onDelete !== undefined;
  if (!(canDispatch || hasSecondaryActions || canDelete || extraActions)) return null;
  return (
    <div className="erp-record-details-footer">
      <div className="erp-details-action-row flex w-full min-w-0 items-center justify-end gap-2">
        {canDispatch ? (
          <Button className="erp-details-primary-action" onClick={onDispatch} size="sm">
            <TruckIcon data-icon="inline-start" />
            Dispatch booking
          </Button>
        ) : null}
        {canDelete ? (
          <Button className="w-fit" onClick={onDelete} size="sm" variant="destructive">
            Delete record
          </Button>
        ) : null}
        {hasSecondaryActions ? (
          <BookingMoreMenu
            canEdit={canEdit}
            onCancel={onCancel}
            onEdit={onEdit}
            onManageBooking={onManageBooking}
            reference={reference}
            view={view}
          />
        ) : null}
        {extraActions}
      </div>
    </div>
  );
}

interface BookingSheetHeaderProps {
  bookingLabel: string;
  workspace: "bookings" | "dispatches";
}

/**
 * Names the sheet by its booking reference and customer. The visible label stays in the accessible
 * description, so the dialog still announces what it is.
 */
function BookingSheetHeader({ bookingLabel, workspace }: BookingSheetHeaderProps) {
  const sheetLabel = workspace === "dispatches" ? "Dispatch details" : "Sale booking details";
  return (
    <SheetHeader>
      <SheetTitle>{bookingLabel || sheetLabel}</SheetTitle>
      {bookingLabel ? <SheetDescription className="sr-only">{sheetLabel}</SheetDescription> : null}
    </SheetHeader>
  );
}

/**
 * Runs one sheet action and shows its refusal in the sheet. Every action clears the last error first, so a
 * retried review does not leave the previous message on screen.
 */
function useActionError() {
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(
    async (action: (() => void | Promise<void>) | undefined, fallback: string) => {
      setError(null);
      try {
        await action?.();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : fallback);
      }
    },
    []
  );
  return { error, run };
}

interface BookingFactsProps {
  role: AccessRole;
  view: SaleBookingDetailView;
}

function BookingFacts({ role, view }: BookingFactsProps) {
  const counts: [string, number | undefined][] = [
    ["Total", view.totalSlabs],
    ["Dispatched", view.dispatchedSlabs],
    ["Reserved", view.remainingSlabs],
  ];
  return (
    <>
      <section aria-label="Area summary">
        <h4 className="font-semibold text-sm">Booking progress</h4>
        <dl className="mt-2 grid grid-cols-3 divide-x border text-center">
          {counts.map(([label, value]) => (
            <div className="flex min-w-0 flex-col gap-1 p-3" key={label}>
              <dt className="text-muted-foreground text-xs">{label}</dt>
              <dd className="font-medium tabular-nums">
                <DetailValue pending={value === undefined}>{countText(value)}</DetailValue>
              </dd>
            </div>
          ))}
        </dl>
        <DetailRows
          rows={[
            ...(view.status === "Cancelled"
              ? ([["Released slabs", countText(view.releasedSlabs)]] as DetailRow[])
              : []),
            ["Remaining billed area", view.remainingBilledSqft],
          ]}
        />
      </section>
      {role === "admin" ? (
        <section aria-label="Booking value" className="border bg-muted/30 p-4">
          <p className="text-muted-foreground text-xs">Dispatched sale value</p>
          <p className="mt-1 font-heading font-medium text-2xl tabular-nums">
            <DetailValue className="h-8 w-40" pending={view.dispatchedValue === undefined}>
              {view.dispatchedValue}
            </DetailValue>
          </p>
          <p className="mt-1 text-muted-foreground text-xs">
            Remaining booking value ·{" "}
            <DetailValue pending={view.remainingValue === undefined}>
              {view.remainingValue}
            </DetailValue>
          </p>
        </section>
      ) : null}
      <DetailNotes notes={view.notes} />
    </>
  );
}

interface BookingDetailsBodyProps {
  cancelOpen: boolean;
  error: string | null;
  extraActions?: ReactNode;
  onCancel?: () => void;
  onCancelBooking?: () => void | Promise<void>;
  onDelete?: () => void;
  onDispatch?: () => void;
  onEdit?: () => void;
  onManageBooking?: () => void;
  onReview?: (approve: boolean) => void | Promise<void>;
  onReviewDispatch?: (approve: boolean) => void | Promise<void>;
  onWithdrawDispatch?: () => void | Promise<void>;
  readOnly?: boolean;
  role: AccessRole;
  setCancelOpen: (open: boolean) => void;
  view: SaleBookingDetailView;
  workspace: "bookings" | "dispatches";
}

/** The sheet body: every section the fetched detail feeds, with the same markup as before. */
function BookingDetailsBody({
  cancelOpen,
  error,
  extraActions,
  onCancel,
  onCancelBooking,
  onDelete,
  onDispatch,
  onEdit,
  onManageBooking,
  onReview,
  onReviewDispatch,
  onWithdrawDispatch,
  readOnly = false,
  role,
  setCancelOpen,
  view,
  workspace,
}: BookingDetailsBodyProps) {
  const showPricing = role === "admin";
  return (
    <div className="erp-record-details flex flex-col gap-6">
      <div className="erp-record-details-body flex flex-col gap-6">
        <div className="erp-record-details-heading flex items-center justify-between gap-3">
          <h3 className="min-w-0 break-all font-heading font-medium text-xl tracking-tight">
            {view.reference === undefined ? (
              <DetailValue className="h-6 w-32" />
            ) : (
              formatFactoryCode(view.reference)
            )}
          </h3>
          <RecordStatusBadge section="bookings" status={view.recordStatus} />
        </div>
        <Separator />
        <BookingOverview view={view} workspace={workspace} />
        <BookingFacts role={role} view={view} />
        <BookingRemainingSelection showPricing={showPricing} view={view} />
        <BookingPendingDispatch
          onReview={readOnly ? undefined : onReviewDispatch}
          onWithdraw={readOnly ? undefined : onWithdrawDispatch}
          showPricing={showPricing}
          view={view}
        />
        {view.pendingChange ? (
          <BookingChangeReview
            change={view.pendingChange}
            onReview={readOnly ? undefined : onReview}
            showPricing={showPricing}
          />
        ) : null}
        {view.dispatches !== undefined && view.dispatches.length > 0 && (
          <section className="flex min-w-0 flex-col gap-3">
            <h4 className="font-semibold text-sm">
              Completed dispatches · {view.dispatches.length}
            </h4>
            <BookingDispatchHistoryTable dispatches={view.dispatches} showPricing={showPricing} />
          </section>
        )}
        {view.cancelledAt ? (
          <RecordDetailFields fields={[["Cancelled on", formatDisplayDate(view.cancelledAt)]]} />
        ) : null}
        {view.history !== undefined && view.history.length > 0 && (
          <details className="text-xs">
            <summary className="cursor-pointer py-2 font-semibold outline-offset-4 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring">
              Approved changes · {view.history.length}
            </summary>
            <ol className="flex flex-col gap-2 pt-2">
              {view.history.map((entry) => (
                <li key={entry.revision}>
                  Revision {entry.revision} → {entry.revision + 1} · {entry.approvedByRole} ·{" "}
                  {formatDisplayDate(entry.approvedAt)}
                </li>
              ))}
            </ol>
          </details>
        )}
        {error !== null && <FieldError role="alert">{error}</FieldError>}
      </div>
      {readOnly ? (
        <DetailFooter extraActions={extraActions} />
      ) : (
        <BookingDetailsActions
          extraActions={extraActions}
          onCancel={onCancel}
          onDelete={onDelete}
          onDispatch={onDispatch}
          onEdit={onEdit}
          onManageBooking={onManageBooking}
          view={view}
        />
      )}
      {!readOnly &&
      view.reference !== undefined &&
      view.revision !== undefined &&
      onCancelBooking !== undefined ? (
        <CancelSaleBookingDialog
          bookingId={view.reference}
          key={`${view.reference}:${cancelOpen}`}
          onCancelBooking={onCancelBooking}
          onOpenChange={setCancelOpen}
          open={cancelOpen}
        />
      ) : null}
    </div>
  );
}

export function SaleBookingDetailsSheet({
  extraActions,
  onCancelBooking,
  onClose,
  onDelete,
  onDispatch,
  onEdit,
  onManageBooking,
  onReview,
  onReviewDispatch,
  onWithdrawDispatch,
  readOnly = false,
  record,
  reference,
  returnFocus,
  workspace = "bookings",
}: SaleBookingDetailsSheetProps) {
  const { role } = useRole();
  const userId = useSessionUserId();
  const code = reference ?? record?.id;
  const detailQuery = useSaleBookingDetail(userId, code);
  const preview = record ? recordDetailPreview<SaleBookingDetailView>(record) : undefined;
  const view =
    useRecordDetailView({ preview, query: detailQuery, toView: saleBookingDetailView }) ??
    SALE_BOOKING_DETAIL_SKELETON;
  const [cancelOpen, setCancelOpen] = useState(false);
  const { error, run } = useActionError();
  const openCancel = useCallback(() => setCancelOpen(true), []);
  // Administrator only, and only when the row's leaf test passed; the same flag the row menu reads.
  const deleteRecord =
    onDelete &&
    record &&
    canDeleteRecord(role) &&
    resolveRecordRowFlags({ record, role, section: "bookings" }).canDelete
      ? () => onDelete(record)
      : undefined;
  // Escape closes the sheet; a menu, select or popover inside it handles (and prevents) its own Escape first.
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        onClose?.();
      }
    },
    [onClose]
  );
  const review = useCallback(
    (approve: boolean) => run(() => onReview?.(approve), "Unable to review this change."),
    [onReview, run]
  );
  const reviewDispatch = useCallback(
    (approve: boolean) =>
      run(() => onReviewDispatch?.(approve), "Unable to review this dispatch request."),
    [onReviewDispatch, run]
  );
  const withdrawDispatch = useCallback(
    () => run(onWithdrawDispatch, "Unable to withdraw this dispatch request."),
    [onWithdrawDispatch, run]
  );
  const bookingLabel = bookingLabelOf(view);
  return (
    <BackDismissibleSheetContent
      className="erp-mobile-overlay erp-details-sheet"
      finalFocus={returnFocus}
      onKeyDown={handleKeyDown}
    >
      <BookingSheetHeader bookingLabel={bookingLabel} workspace={workspace} />
      <div className="erp-details-content min-h-0 flex-1 overflow-y-auto p-5">
        <BookingDetailsBody
          cancelOpen={cancelOpen}
          error={error}
          extraActions={extraActions}
          onCancel={onCancelBooking && !readOnly ? openCancel : undefined}
          onCancelBooking={onCancelBooking}
          onDelete={deleteRecord}
          onDispatch={readOnly ? undefined : onDispatch}
          onEdit={readOnly ? undefined : onEdit}
          onManageBooking={readOnly ? undefined : onManageBooking}
          onReview={onReview ? review : undefined}
          onReviewDispatch={onReviewDispatch ? reviewDispatch : undefined}
          onWithdrawDispatch={onWithdrawDispatch ? withdrawDispatch : undefined}
          readOnly={readOnly}
          role={role}
          setCancelOpen={setCancelOpen}
          view={view}
          workspace={workspace}
        />
      </div>
    </BackDismissibleSheetContent>
  );
}
