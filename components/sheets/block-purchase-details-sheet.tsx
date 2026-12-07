"use client";

import { PencilIcon, Trash2Icon } from "lucide-react";
import type { ReactNode } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { RecordStatusBadge } from "@/components/shared/record-status-badge";
import { BackDismissibleSheetContent } from "@/components/sheets/shared/back-dismissible-sheet";
import { DetailFooter } from "@/components/sheets/shared/detail-footer";
import {
  DetailNotes,
  type DetailRow,
  DetailRows,
  DetailSection,
  DetailValue,
} from "@/components/sheets/shared/detail-view";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useRecordDetailView } from "@/hooks/use-record-detail-view";
import {
  BLOCK_PURCHASE_DETAIL_SKELETON,
  type BlockPurchaseDetailView,
  blockPurchaseDetailView,
} from "@/lib/factory/block-purchase-detail-view";
import { type FactoryRecord, type RecordStatus, sectionConfig } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { recordDetailPreview, resolveRecordRowFlags } from "@/lib/factory/record-rows";
import { type AccessRole, canDeleteRecord, canEditSection } from "@/lib/shell/access";
import { useBlockPurchaseDetail } from "@/queries/purchases/use-block-purchase-detail";
import type { RecordDetailsInput } from "@/types/record-details";

interface BlockPurchaseDetailsProps extends Omit<RecordDetailsInput, "section" | "onEdit"> {
  extraActions?: ReactNode;
  onDelete?: (record: FactoryRecord) => void;
  onEdit?: () => void;
  readOnly?: boolean;
}

const PENDING_BATCH_CODES = ["pending-1", "pending-2", "pending-3"];

interface PurchasePriceProps {
  price?: string;
  role: AccessRole;
  unit?: string;
}

/** The admin-only price card: `—` is the masked or absent price, so the card stays out. */
function PurchasePrice({ price, role, unit }: PurchasePriceProps) {
  if (role !== "admin" || price === "—") {
    return null;
  }
  return (
    <section aria-label="Purchase price" className="border bg-muted/30 p-4">
      <p className="text-muted-foreground text-xs">Purchase price</p>
      <p className="mt-1 font-heading font-medium text-2xl tabular-nums">
        <DetailValue className="h-8 w-32" pending={price === undefined}>
          {price}
        </DetailValue>
      </p>
      <p className="mt-1 text-muted-foreground text-xs">
        <DetailValue pending={unit === undefined}>
          {unit === "CBM" ? "per m³" : "Lump sum · per block"}
        </DetailValue>
      </p>
    </section>
  );
}

interface BlockPurchaseViewProps {
  role: AccessRole;
  view: BlockPurchaseDetailView;
}

function PurchaseDetails({ role, view }: BlockPurchaseViewProps) {
  const rows: DetailRow[] = [
    ["Quarry", view.quarryName],
    ["Colour", view.colourName],
    ["Purchase batch", view.purchaseBatch],
  ];
  if (role !== "admin") {
    rows.push(["Pricing method", view.unit]);
  }
  rows.push(["Billed quantity", view.billedQuantity]);
  return (
    <DetailSection ariaLabel="Purchase details" title="Purchase details">
      <DetailRows rows={rows} />
    </DetailSection>
  );
}

/** The receipt line's measurements, its pending measurement states, or its absence. */
function ReceivingMeasurements({ view }: { view: BlockPurchaseDetailView }) {
  if (view.received === undefined || (view.received && view.measured === undefined)) {
    return (
      <DetailSection ariaLabel="Receiving measurements" title="Receiving">
        <p className="mt-2 border bg-muted/20 p-3 text-muted-foreground text-xs">
          <DetailValue className="h-4 w-40" pending />
        </p>
      </DetailSection>
    );
  }
  if (!view.received) {
    return (
      <DetailSection ariaLabel="Receiving measurements" title="Receiving">
        <p className="mt-2 border bg-muted/20 p-3 text-muted-foreground text-xs">
          Awaiting receipt
        </p>
      </DetailSection>
    );
  }
  if (!view.measured) {
    return (
      <DetailSection ariaLabel="Receiving measurements" title="Receiving">
        <p className="mt-2 border bg-muted/20 p-3 text-muted-foreground text-xs">
          Received · measurements pending
        </p>
      </DetailSection>
    );
  }
  const rows: DetailRow[] = [
    ["Actual dimensions", view.dimensions],
    ["Received volume", view.volume],
    ["Quantity variance", view.variance],
  ];
  return (
    <DetailSection ariaLabel="Receiving measurements" title="Receiving">
      <DetailRows rows={rows} />
    </DetailSection>
  );
}

function PurchaseBatchSummary({ role, view }: BlockPurchaseViewProps) {
  if (view.batchBlockCount === 0) {
    return null;
  }
  const rows: DetailRow[] = [
    [
      "Blocks in batch",
      view.batchBlockCount === undefined ? undefined : String(view.batchBlockCount),
    ],
    // The detail reports no total billed on a lump-sum purchase, so the row cannot appear.
    ["Total billed", view.unit === "CBM" ? view.batchTotalBilled : "—"],
  ];
  if (role === "admin") {
    rows.push(["Batch total", view.batchTotalCost]);
  }
  return (
    <DetailSection ariaLabel="Purchase batch contents" title="Batch summary">
      <DetailRows rows={rows} />
      <details className="text-xs">
        <summary className="cursor-pointer py-2 text-muted-foreground">
          View blocks in batch
        </summary>
        <ul className="flex flex-wrap gap-2 pt-1">
          {view.batchBlockCodes === undefined
            ? PENDING_BATCH_CODES.map((key) => (
                <li className="border bg-muted/20 px-2 py-1" key={key}>
                  <Skeleton aria-hidden="true" className="h-4 w-16" />
                </li>
              ))
            : view.batchBlockCodes.map((code) => (
                <li className="border bg-muted/20 px-2 py-1 font-mono" key={code}>
                  {formatFactoryCode(code)}
                </li>
              ))}
        </ul>
      </details>
    </DetailSection>
  );
}

function BlockPurchaseDetails({
  extraActions,
  onDelete,
  onEdit,
  readOnly = false,
  record,
  reference,
}: BlockPurchaseDetailsProps) {
  const { role } = useRole();
  const userId = useSessionUserId();
  const code = reference ?? record?.id;
  const detailQuery = useBlockPurchaseDetail(userId, code);
  const preview = record ? recordDetailPreview<BlockPurchaseDetailView>(record) : undefined;
  const view =
    useRecordDetailView({ preview, query: detailQuery, toView: blockPurchaseDetailView }) ??
    BLOCK_PURCHASE_DETAIL_SKELETON;
  // The sheet opened from a row: the row's own flag (admin and the server's leaf test) decides.
  const removeRecord =
    !readOnly &&
    record &&
    onDelete &&
    canDeleteRecord(role) &&
    resolveRecordRowFlags({ record, role, section: "blocks" }).canDelete
      ? () => onDelete(record)
      : null;

  return (
    <div className="erp-record-details flex flex-col gap-6">
      <div className="erp-record-details-body flex flex-col gap-6">
        <div className="erp-record-details-heading flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <h3 className="min-w-0 break-all font-heading font-medium text-xl tracking-tight">
              {code ? formatFactoryCode(code) : <DetailValue className="h-6 w-32" />}
            </h3>
            <RecordStatusBadge section="blocks" status={view.status as RecordStatus | undefined} />
          </div>
          <span className="text-muted-foreground text-xs">
            <DetailValue pending={view.marked === undefined}>Marked {view.marked}</DetailValue>
          </span>
        </div>
        <Separator />
        <PurchasePrice price={view.price} role={role} unit={view.unit} />
        <PurchaseDetails role={role} view={view} />
        <ReceivingMeasurements view={view} />
        <PurchaseBatchSummary role={role} view={view} />
        <DetailNotes notes={view.notes} />
      </div>
      <DetailFooter extraActions={extraActions}>
        {!readOnly && onEdit && canEditSection(role, "blocks") ? (
          <Button className="w-fit" onClick={onEdit} size="sm" variant="outline">
            <PencilIcon data-icon="inline-start" />
            Edit purchase
          </Button>
        ) : null}
        {removeRecord ? (
          <Button className="w-fit" onClick={removeRecord} size="sm" variant="destructive">
            <Trash2Icon data-icon="inline-start" />
            Delete record
          </Button>
        ) : null}
      </DetailFooter>
    </div>
  );
}

interface BlockPurchaseDetailsSheetProps extends BlockPurchaseDetailsProps {}

// The parent retains the sheet root so route changes do not recreate its history lifecycle.
export function BlockPurchaseDetailsSheet({
  extraActions,
  onDelete,
  onEdit,
  readOnly,
  record,
  reference,
}: BlockPurchaseDetailsSheetProps) {
  return (
    <BackDismissibleSheetContent className="erp-mobile-overlay erp-details-sheet">
      <SheetHeader>
        <SheetTitle>{sectionConfig.blocks.singular} details</SheetTitle>
      </SheetHeader>
      <div className="erp-details-content min-h-0 flex-1 overflow-y-auto p-5">
        <BlockPurchaseDetails
          extraActions={extraActions}
          onDelete={onDelete}
          onEdit={onEdit}
          readOnly={readOnly}
          record={record}
          reference={reference}
        />
      </div>
    </BackDismissibleSheetContent>
  );
}
