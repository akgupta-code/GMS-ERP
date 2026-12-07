"use client";

import { PencilIcon, Trash2Icon } from "lucide-react";
import { type ReactNode, useCallback } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { DataAreaError } from "@/components/shared/data-area-error";
import { RecordNotesSection } from "@/components/shared/record-notes";
import { BackDismissibleSheetContent } from "@/components/sheets/shared/back-dismissible-sheet";
import {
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
import { decimal } from "@/lib/factory/factory-operations";
import {
  PROCESSING_DETAIL_SKELETON,
  type ProcessingConsumableView,
  type ProcessingDetailView,
  processingDetailView,
} from "@/lib/factory/processing-detail-view";
import { recordDetailPreview, resolveRecordRowFlags } from "@/lib/factory/record-rows";
import { type AccessRole, canDeleteRecord, canEditSection } from "@/lib/shell/access";
import { useProcessingDetail } from "@/queries/processing/use-processing-detail";
import {
  sumCostNotRecovered,
  useScrapCostNotRecovered,
} from "@/queries/scrap/use-scrap-cost-not-recovered";
import type { RecordDetailsInput } from "@/types/record-details";
import { errorMessage } from "@/utils/error-message";
import { formatCost } from "@/utils/format-money";

interface ProcessingDetailsProps extends Omit<RecordDetailsInput, "section" | "onEdit"> {
  extraActions?: ReactNode;
  onDelete?: (record: FactoryRecord) => void;
  onEdit?: () => void;
  readOnly?: boolean;
}

const PENDING_CONSUMABLE_LINES = ["pending-1", "pending-2"];

interface ProcessingCostProps {
  cost?: string;
  /** Rupees the entry's scrap left unrecovered; the row shows only when above zero. */
  notRecovered: number;
}

function ProcessingCost({ cost, notRecovered }: ProcessingCostProps) {
  return (
    <section aria-label="Processing cost" className="border bg-muted/30 p-4">
      <p className="text-muted-foreground text-xs">Processing cost</p>
      <p className="mt-1 font-heading font-medium text-2xl tabular-nums">
        <DetailValue className="h-8 w-40" pending={cost === undefined}>
          {cost}
        </DetailValue>
      </p>
      {notRecovered > 0 ? (
        <p className="mt-3 flex items-baseline justify-between gap-4 border-t pt-3 text-xs">
          <span className="text-muted-foreground">Cost not recovered</span>
          <span className="font-medium tabular-nums">{formatCost(notRecovered)}</span>
        </p>
      ) : null}
    </section>
  );
}

const PROCESSING_CODE_PATTERN = /^#?PRC-(\d+)$/;

/** The entry's number from its `PRC-n` code; null when the code is not one. */
function processingNumberOf(code: string | undefined): number | null {
  const match = code?.match(PROCESSING_CODE_PATTERN);
  return match ? Number(match[1]) : null;
}

function SlabOutcome({ view }: { view: ProcessingDetailView }) {
  const counts = [
    ["Selected", view.selectedCount],
    ["Good", view.goodCount],
    ["Scrapped", view.scrappedCount],
  ] as const;
  const showSlabUins = view.selectedCount === undefined || view.selectedCount > 0;

  return (
    <section aria-label="Slab outcome">
      <h4 className="font-semibold text-sm">Slab outcome</h4>
      <dl className="mt-2 grid grid-cols-3 divide-x border text-center">
        {counts.map(([label, count]) => (
          <div className="flex flex-col gap-1 p-3" key={label}>
            <dt className="text-muted-foreground text-xs">{label}</dt>
            <dd className="font-medium tabular-nums">
              <DetailValue pending={count === undefined}>{count}</DetailValue>
            </dd>
          </div>
        ))}
      </dl>
      {showSlabUins ? (
        <details className="mt-2 text-xs">
          <summary className="cursor-pointer py-2 text-muted-foreground">
            View slab UINs ·{" "}
            <DetailValue className="h-3 w-6" pending={view.selectedCount === undefined}>
              {view.selectedCount}
            </DetailValue>
          </summary>
          <p className="break-all border bg-muted/20 p-3 font-mono">
            <DetailValue pending={view.slabUins === undefined}>{view.slabUins}</DetailValue>
          </p>
        </details>
      ) : null}
    </section>
  );
}

interface ProcessingConsumablesProps {
  lines?: ProcessingConsumableView[];
  role: AccessRole;
}

function ProcessingConsumables({ lines, role }: ProcessingConsumablesProps) {
  if (lines?.length === 0) {
    return (
      <section aria-label="Consumables used">
        <h4 className="font-semibold text-sm">Consumables used</h4>
        <p className="mt-2 text-muted-foreground text-xs">No consumables recorded.</p>
      </section>
    );
  }

  return (
    <section aria-label="Consumables used">
      <h4 className="font-semibold text-sm">Consumables used</h4>
      {lines === undefined ? (
        <ul className="mt-2 flex flex-col divide-y divide-border">
          {PENDING_CONSUMABLE_LINES.map((key) => (
            <li className="py-3" key={key}>
              <Skeleton aria-hidden="true" className="h-4 w-32" />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="mt-2 flex flex-col divide-y divide-border">
          {lines.map((line) => (
            <li className="flex items-start justify-between gap-4 py-3" key={line.lineKey}>
              <div className="min-w-0">
                <p className="wrap-break-word font-medium text-sm">
                  {line.item || "Unspecified consumable"}
                </p>
                <p className="mt-1 text-muted-foreground text-xs tabular-nums">
                  {decimal(Number(line.processedArea))} {line.unit} processed
                </p>
              </div>
              {role === "admin" && line.cost !== undefined ? (
                <p className="shrink-0 text-right font-medium text-sm tabular-nums">
                  {formatCost(line.cost)}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ProcessingDetails({
  extraActions,
  onDelete,
  onEdit,
  readOnly = false,
  record,
  reference,
}: ProcessingDetailsProps) {
  const { role } = useRole();
  const userId = useSessionUserId();
  const code = reference ?? record?.id;
  const detailQuery = useProcessingDetail(userId, code);
  const processingNumber = processingNumberOf(code);
  const lossQuery = useScrapCostNotRecovered(
    userId,
    {
      processingNumbers: processingNumber === null ? [] : [processingNumber],
      scrapIds: [],
      slabCodes: [],
    },
    role === "admin"
  );
  const notRecovered = sumCostNotRecovered(lossQuery.data?.losses);
  const { refetch } = detailQuery;
  const retry = useCallback(async () => {
    await refetch();
  }, [refetch]);
  const preview = record ? recordDetailPreview<ProcessingDetailView>(record) : undefined;
  const view =
    useRecordDetailView({ preview, query: detailQuery, toView: processingDetailView }) ??
    PROCESSING_DETAIL_SKELETON;
  const flags = record ? resolveRecordRowFlags({ record, role, section: "processing" }) : null;
  // The sheet opened from a row: the row's own flag (admin and the server's leaf test) decides.
  const removeRecord =
    !readOnly && record && onDelete && canDeleteRecord(role) && flags?.canDelete === true
      ? () => onDelete(record)
      : null;
  const subtitle = [view.stage, view.startedAt]
    .filter((value) => value !== undefined && value !== "—")
    .join(" · ");
  const subtitlePending = view.stage === undefined || view.startedAt === undefined;
  // Neither read returns the entry's notes, so the clicked record stays their only source.
  const notes = record?.notes?.trim() ? record.notes : undefined;
  const runRows: DetailRow[] = [
    ["Processing line", view.machineName || "—"],
    ["Source sawing job", view.sourceJobs],
  ];

  return (
    <div className="erp-record-details flex flex-col gap-6">
      <div className="erp-record-details-body flex flex-col gap-6">
        <div className="erp-record-details-heading flex flex-col gap-2">
          <h3 className="font-heading font-medium text-xl tracking-tight">
            {code ? formatFactoryCode(code) : <DetailValue className="h-6 w-32" />}
          </h3>
          {subtitlePending || subtitle ? (
            <p className="text-muted-foreground text-xs">
              <DetailValue pending={subtitlePending}>{subtitle}</DetailValue>
            </p>
          ) : null}
        </div>
        <Separator />
        {detailQuery.error ? (
          <DataAreaError
            message={errorMessage(detailQuery.error, "The processing job could not be loaded.")}
            onRetry={retry}
          />
        ) : null}
        {role === "admin" ? (
          <ProcessingCost cost={view.processingCost} notRecovered={notRecovered} />
        ) : null}
        <SlabOutcome view={view} />
        <DetailSection ariaLabel="Processing run" title="Run details">
          <DetailRows rows={runRows} />
        </DetailSection>
        <ProcessingConsumables lines={view.consumables} role={role} />
        {notes ? <RecordNotesSection notes={notes} /> : null}
      </div>
      <div className="erp-record-details-footer flex flex-wrap gap-2">
        {!readOnly && onEdit && canEditSection(role, "processing") && record?.operation ? (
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
        {extraActions}
      </div>
    </div>
  );
}

interface ProcessingDetailsSheetProps extends ProcessingDetailsProps {}

export function ProcessingDetailsSheet({
  extraActions,
  onDelete,
  onEdit,
  readOnly,
  record,
  reference,
}: ProcessingDetailsSheetProps) {
  return (
    <BackDismissibleSheetContent className="erp-mobile-overlay erp-details-sheet">
      <SheetHeader>
        <SheetTitle>{sectionConfig.processing.singular} details</SheetTitle>
      </SheetHeader>
      <div className="erp-details-content min-h-0 flex-1 overflow-y-auto p-5">
        <ProcessingDetails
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
