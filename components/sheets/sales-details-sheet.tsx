"use client";

import type { ReactNode } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { RecordStatusBadge } from "@/components/shared/record-status-badge";
import { SummaryValues } from "@/components/shared/summary-values";
import { BackDismissibleSheetContent } from "@/components/sheets/shared/back-dismissible-sheet";
import { DetailFooter } from "@/components/sheets/shared/detail-footer";
import {
  DetailNotes,
  type DetailRow,
  DetailRows,
  DetailValue,
} from "@/components/sheets/shared/detail-view";
import { BookingDispatchHistoryTable } from "@/components/tables/booking-dispatch-history-table";
import {
  type BookingLotTotalRow,
  BookingLotTotalsView,
} from "@/components/tables/booking-lot-totals-table";
import { BookingMeasurementReadTable } from "@/components/tables/booking-measurement-read-table";
import { Separator } from "@/components/ui/separator";
import { SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { SALE_EARNINGS_FIELDS, SALE_VALUE_FIELDS } from "@/constants/record-presentation";
import { useRecordDetailView } from "@/hooks/use-record-detail-view";
import { type FactoryRecord, sectionConfig } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { recordDetailPreview } from "@/lib/factory/record-rows";
import {
  SALE_DETAIL_SKELETON,
  type SaleDetailView,
  saleCostNote,
  saleDetailView,
} from "@/lib/factory/sale-detail-view";
import type { AccessRole } from "@/lib/shell/access";
import { useSaleCostNotes } from "@/queries/master-rates/use-sale-cost-notes";
import { useSaleDetail } from "@/queries/sales/use-sale-detail";

interface SalesDetailsProps {
  extraActions?: ReactNode;
  record?: FactoryRecord;
  reference?: string;
}

const SALE_CONTEXT_FIELDS = ["Sale booking", "Customer", "Customers (legacy)", "Lots", "Allowance"];
const SALE_AREA_FIELDS = [
  "Pieces selected",
  "Actual sq. ft.",
  "Billed sq. ft.",
  "Difference",
  "Chargeable sq. ft.",
];
const PENDING_SECTION_ROWS = ["pending-1", "pending-2"];

/** The lot table's rows: the detail read's lot figures in the view's vocabulary. */
function lotRows(lots: SaleDetailView["lotTotals"]): BookingLotTotalRow[] {
  return (lots ?? []).map((lot) => ({
    billedSqft: lot.billedSqft,
    lotId: `LOT-${lot.lotNumber}`,
    lotName: lot.lotName,
    prices: lot.prices,
    revenue: lot.revenue,
    slabCount: lot.slabCount,
  }));
}

/** `getRecordDetailFields` for the sales section, rebuilt from the sheet's view. */
function saleFields(view: SaleDetailView, showPricing: boolean): DetailRow[] {
  return [
    ["Inventory lot", view.inventoryLot],
    ["Sale date", view.soldOn],
    ...(showPricing
      ? ([["Sale price per billed sq. ft. (₹)", view.pricePerSqft]] as DetailRow[])
      : []),
    ["Customer", view.customerName],
    ["Sale booking", view.bookingCode],
    ["Lots", view.lots],
    ["Allowance", view.allowance],
    ["Chargeable sq. ft.", view.chargeableSqft],
    ["Pieces selected", view.piecesSelected],
    ["Actual sq. ft.", view.actualSqft],
    ["Billed sq. ft.", view.billedSqft],
    ["Difference", view.difference],
    ...(showPricing
      ? ([
          ["Sale price / sq. ft.", view.salePrice],
          ["Sale total", view.saleValue],
          ["Allocated cost", view.allocatedCost],
          ["Net earnings", view.net],
        ] as DetailRow[])
      : []),
  ];
}

/** The placeholder body for a block the row read does not carry and the detail read has not sent. */
function PendingSectionRows() {
  return (
    <ul className="flex flex-col divide-y divide-border">
      {PENDING_SECTION_ROWS.map((key) => (
        <li className="py-3" key={key}>
          <Skeleton aria-hidden="true" className="h-4 w-full" />
        </li>
      ))}
    </ul>
  );
}

interface SaleSectionProps {
  role: AccessRole;
  view: SaleDetailView;
}

function MeasurementSheet({ role, view }: SaleSectionProps) {
  if (view.rows?.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-3">
      <h4 className="font-semibold">Measurement sheet</h4>
      {view.rows === undefined ? (
        <PendingSectionRows />
      ) : (
        <>
          <BookingLotTotalsView rows={lotRows(view.lotTotals)} showPricing={role === "admin"} />
          <details className="text-xs">
            <summary className="cursor-pointer py-2 font-medium outline-offset-4 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring">
              Individual slab measurements · {view.piecesSelected}
            </summary>
            <BookingMeasurementReadTable rows={view.rows} />
          </details>
        </>
      )}
    </div>
  );
}

function DispatchHistory({ role, view }: SaleSectionProps) {
  if (view.dispatches?.length === 0) {
    return null;
  }
  return (
    <section aria-label="Dispatch history" className="flex flex-col gap-3">
      <h4 className="font-semibold text-sm">Dispatch history</h4>
      {view.dispatches === undefined ? (
        <PendingSectionRows />
      ) : (
        <BookingDispatchHistoryTable dispatches={view.dispatches} showPricing={role === "admin"} />
      )}
    </section>
  );
}

function SalesDetails({ extraActions, record, reference }: SalesDetailsProps) {
  const { role } = useRole();
  const userId = useSessionUserId();
  const code = reference ?? record?.id;
  const detailQuery = useSaleDetail(userId, code);
  const costNotes = useSaleCostNotes(userId, detailQuery.data?.saleId ?? "", role === "admin");
  const costNote = costNotes.data ? saleCostNote(costNotes.data) : null;
  const preview = record ? recordDetailPreview<SaleDetailView>(record) : undefined;
  const view =
    useRecordDetailView({ preview, query: detailQuery, toView: saleDetailView }) ??
    SALE_DETAIL_SKELETON;
  const fields = saleFields(view, role === "admin");
  const contextFields = fields.filter(([label]) => SALE_CONTEXT_FIELDS.includes(label));
  const areaFields = fields.filter(([label]) => SALE_AREA_FIELDS.includes(label));
  const valueFields = fields.filter(([label]) => SALE_VALUE_FIELDS.includes(label));
  const earningsFields = fields.filter(([label]) => SALE_EARNINGS_FIELDS.includes(label));
  const otherFields = fields.filter(
    ([label]) =>
      !(
        SALE_CONTEXT_FIELDS.includes(label) ||
        SALE_AREA_FIELDS.includes(label) ||
        SALE_VALUE_FIELDS.includes(label) ||
        SALE_EARNINGS_FIELDS.includes(label)
      )
  );
  return (
    <div className="erp-record-details flex flex-col gap-6">
      <div className="erp-record-details-body flex flex-col gap-6">
        <div className="erp-record-details-heading flex items-center justify-between gap-3">
          <h3 className="min-w-0 break-all font-heading font-medium text-xl tracking-tight">
            {code ? formatFactoryCode(code) : <DetailValue className="h-6 w-32" />}
          </h3>
          <RecordStatusBadge section="sales" status="Sold" />
        </div>
        <Separator />
        {contextFields.length > 0 ? (
          <section aria-label="Sale details">
            <h4 className="font-semibold text-sm">Sale details</h4>
            <DetailRows rows={contextFields} />
          </section>
        ) : null}
        {areaFields.length > 0 ? (
          <section aria-label="Area summary">
            <h4 className="font-semibold text-sm">Area summary</h4>
            <DetailRows rows={areaFields} />
          </section>
        ) : null}
        {role === "admin" && valueFields.length > 0 ? (
          <section aria-label="Sale value">
            <h4 className="font-semibold text-sm">Sale value</h4>
            <SummaryValues prominent="Sale total" rows={valueFields} />
          </section>
        ) : null}
        {role === "admin" && earningsFields.length > 0 ? (
          <section aria-label="Sale earnings">
            <h4 className="font-semibold text-sm">Earnings</h4>
            <SummaryValues prominent="Net earnings" rows={earningsFields} />
            {costNote === null ? null : (
              <p className="mt-1 text-muted-foreground text-xs">{costNote}</p>
            )}
          </section>
        ) : null}
        {otherFields.length > 0 ? (
          <section aria-label="Additional sale details">
            <h4 className="font-semibold text-sm">Additional details</h4>
            <DetailRows rows={otherFields} />
          </section>
        ) : null}
        <DetailNotes notes={view.notes} />
        <MeasurementSheet role={role} view={view} />
        <DispatchHistory role={role} view={view} />
      </div>
      <DetailFooter extraActions={extraActions} />
    </div>
  );
}

interface SalesDetailsSheetProps {
  extraActions?: ReactNode;
  /** The row the details sheet was opened from, so the preview can paint before the read lands. */
  record?: FactoryRecord;
  /** The sale reference when the sheet opens without its row, `SAL-n`. */
  reference?: string;
}

export function SalesDetailsSheet({ extraActions, record, reference }: SalesDetailsSheetProps) {
  return (
    <BackDismissibleSheetContent className="erp-mobile-overlay erp-details-sheet">
      <SheetHeader>
        <SheetTitle>{sectionConfig.sales.singular} details</SheetTitle>
      </SheetHeader>
      <div className="erp-details-content min-h-0 flex-1 overflow-y-auto p-5">
        <SalesDetails extraActions={extraActions} record={record} reference={reference} />
      </div>
    </BackDismissibleSheetContent>
  );
}
