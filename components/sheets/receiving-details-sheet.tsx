"use client";

import { PencilIcon, Trash2Icon } from "lucide-react";
import type { ReactNode } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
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
import { type FactoryRecord, sectionConfig } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import {
  RECEIPT_DETAIL_SKELETON,
  type ReceiptDetailView,
  type ReceiptLineView,
  receiptDetailView,
} from "@/lib/factory/receipt-detail-view";
import { recordDetailPreview, resolveRecordRowFlags } from "@/lib/factory/record-rows";
import { canDeleteRecord, canEditSection } from "@/lib/shell/access";
import { useReceiptDetail } from "@/queries/receipts/use-receipt-detail";
import type { RecordDetailsInput } from "@/types/record-details";

interface ReceivingDetailsProps extends Omit<RecordDetailsInput, "section" | "onEdit"> {
  extraActions?: ReactNode;
  onDelete?: (record: FactoryRecord) => void;
  onEdit?: () => void;
  readOnly?: boolean;
}

const PENDING_BLOCK_LINES = ["pending-1", "pending-2"];

function ReceivedBlockMeasurements({ lines }: { lines?: ReceiptLineView[] }) {
  if (lines?.length === 0) {
    return null;
  }
  return (
    <section aria-label="Received block measurements">
      <h4 className="font-semibold text-sm">
        Received blocks{lines === undefined ? null : ` · ${lines.length}`}
      </h4>
      {lines === undefined ? (
        <ul className="mt-2 flex flex-col divide-y divide-border">
          {PENDING_BLOCK_LINES.map((key) => (
            <li className="py-3" key={key}>
              <Skeleton aria-hidden="true" className="h-4 w-32" />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="mt-2 flex flex-col divide-y divide-border">
          {lines.map((line) => (
            <li className="py-3" key={line.blockCode}>
              <p className="font-medium font-mono text-sm">{formatFactoryCode(line.blockCode)}</p>
              {line.measured ? (
                <dl className="mt-2 flex flex-col gap-1 text-xs">
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Dimensions</dt>
                    <dd className="text-right tabular-nums">{line.dimensions}</dd>
                  </div>
                  {lines.length > 1 ? (
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">Volume</dt>
                      <dd className="text-right tabular-nums">
                        <DetailValue pending={line.volume === undefined}>{line.volume}</DetailValue>
                      </dd>
                    </div>
                  ) : null}
                </dl>
              ) : (
                <p className="mt-1 text-muted-foreground text-xs">Measurements pending</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ReceivingDetails({
  extraActions,
  onDelete,
  onEdit,
  readOnly = false,
  record,
  reference,
}: ReceivingDetailsProps) {
  const { role } = useRole();
  const userId = useSessionUserId();
  const code = reference ?? record?.id;
  const detailQuery = useReceiptDetail(userId, code);
  const preview = record ? recordDetailPreview<ReceiptDetailView>(record) : undefined;
  const view =
    useRecordDetailView({ preview, query: detailQuery, toView: receiptDetailView }) ??
    RECEIPT_DETAIL_SKELETON;
  // The sheet opened from a row: the row's own flag (admin and the server's leaf test) decides.
  const removeRecord =
    !readOnly &&
    record &&
    onDelete &&
    canDeleteRecord(role) &&
    resolveRecordRowFlags({ record, role, section: "receiving" }).canDelete
      ? () => onDelete(record)
      : null;
  const details: DetailRow[] = [
    ["Source quarry", view.quarryName],
    ["Carrier", view.carrierName],
    ["Vehicle No.", view.vehicleNo],
    ["Transport charge", view.transportCharge],
  ];

  return (
    <div className="erp-record-details flex flex-col gap-6">
      <div className="erp-record-details-body flex flex-col gap-6">
        <div className="erp-record-details-heading flex flex-col gap-2">
          <h3 className="font-heading font-medium text-xl tracking-tight">
            {code ? formatFactoryCode(code) : <DetailValue className="h-6 w-32" />}
          </h3>
          <p className="text-muted-foreground text-xs">
            <DetailValue pending={view.receivedAt === undefined}>
              Received {view.receivedAt}
            </DetailValue>
          </p>
        </div>
        <Separator />
        <section aria-label="Receipt summary" className="border bg-muted/30 p-4">
          <p className="text-muted-foreground text-xs">Total received volume</p>
          <p className="mt-1 font-heading font-medium text-2xl tabular-nums">
            <DetailValue className="h-8 w-40" pending={view.volumeText === undefined}>
              {view.volumeText}
            </DetailValue>
          </p>
        </section>
        <DetailSection ariaLabel="Receipt details" title="Receipt details">
          <DetailRows rows={details} />
        </DetailSection>
        <ReceivedBlockMeasurements lines={view.lines} />
        <DetailNotes notes={view.notes} />
      </div>
      <DetailFooter extraActions={extraActions}>
        {!readOnly && onEdit && canEditSection(role, "receiving") ? (
          <Button className="w-fit" onClick={onEdit} size="sm" variant="outline">
            <PencilIcon data-icon="inline-start" />
            Edit record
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

interface ReceivingDetailsSheetProps extends ReceivingDetailsProps {}

// The receiving workspace owns the history-aware sheet root.
export function ReceivingDetailsSheet({
  extraActions,
  onDelete,
  onEdit,
  readOnly,
  record,
  reference,
}: ReceivingDetailsSheetProps) {
  return (
    <BackDismissibleSheetContent className="erp-mobile-overlay erp-details-sheet">
      <SheetHeader>
        <SheetTitle>{sectionConfig.receiving.singular} details</SheetTitle>
      </SheetHeader>
      <div className="erp-details-content min-h-0 flex-1 overflow-y-auto p-5">
        <ReceivingDetails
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
