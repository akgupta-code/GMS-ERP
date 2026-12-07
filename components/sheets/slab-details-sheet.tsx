"use client";

import { PencilIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { RecordOperationLines } from "@/components/shared/record-operation-lines";
import { RecordStatusBadge } from "@/components/shared/record-status-badge";
import { BackDismissibleSheetContent } from "@/components/sheets/shared/back-dismissible-sheet";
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
import { useDraftMasters, useDraftRateSchedule } from "@/hooks/use-draft-masters";
import { useRecordDetailView } from "@/hooks/use-record-detail-view";
import { sectionConfig } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { recordDetailPreview, resolveRecordRowFlags } from "@/lib/factory/record-rows";
import {
  SLAB_DETAIL_SKELETON,
  type SlabDetailView,
  slabDetailView,
} from "@/lib/factory/slab-detail-view";
import {
  sumCostNotRecovered,
  useScrapCostNotRecovered,
} from "@/queries/scrap/use-scrap-cost-not-recovered";
import { useSlabDetail } from "@/queries/slabs/use-slab-detail";
import type { RecordDetailsInput } from "@/types/record-details";
import { formatCost } from "@/utils/format-money";

interface SlabDetailsProps extends Omit<RecordDetailsInput, "section" | "onEdit"> {
  extraActions?: ReactNode;
  onEdit?: () => void;
  readOnly?: boolean;
}

/** A line the sheet keeps out: waiting on the detail read, or known to print nothing. */
function visible([, value]: DetailRow): boolean {
  return value === undefined || (value.trim() !== "" && value !== "—");
}

function SlabDetails({
  extraActions,
  onEdit,
  readOnly = false,
  record,
  reference,
}: SlabDetailsProps) {
  const { role } = useRole();
  const rateSchedule = useDraftRateSchedule("slabs", record?.operation);
  const master = useDraftMasters("slabs", record?.operation, undefined, rateSchedule.data);
  const userId = useSessionUserId();
  const code = reference ?? record?.id;
  const detailQuery = useSlabDetail(userId, code);
  const lossQuery = useScrapCostNotRecovered(
    userId,
    { processingNumbers: [], scrapIds: [], slabCodes: code ? [code] : [] },
    role === "admin"
  );
  const notRecovered = sumCostNotRecovered(lossQuery.data?.losses);
  const preview = record ? recordDetailPreview<SlabDetailView>(record) : undefined;
  const view =
    useRecordDetailView({ preview, query: detailQuery, toView: slabDetailView }) ??
    SLAB_DETAIL_SKELETON;
  const overview: DetailRow[] = [
    ["Area", view.area],
    ["Slab volume", view.volume],
    ["Accumulated cost", view.cost],
  ];
  if (role === "admin" && notRecovered > 0) {
    overview.push(["Cost not recovered", formatCost(notRecovered)]);
  }
  const overviewRows = overview.filter(visible);
  const sourceRows: DetailRow[] = [
    ["Source slab dimensions", view.sourceDimensions],
    ["Source quarry", view.quarry],
    ["Source piece", view.piece],
  ];
  const yieldRows: DetailRow[] = [["Dimensional wastage", view.dimensionalWastage]];
  const otherRows: DetailRow[] = [["Slab thickness (mm)", view.thickness]];
  const hasOverview = view.dimensions !== "—" || overviewRows.length > 0;
  const canEdit =
    !readOnly && onEdit !== undefined && record
      ? resolveRecordRowFlags({ record, role, section: "slabs" }).canEdit
      : false;

  return (
    <div className="erp-record-details flex flex-col gap-6">
      <div className="erp-record-details-body flex flex-col gap-6">
        <div className="erp-record-details-heading flex items-center justify-between gap-3">
          <h3 className="min-w-0 break-all font-heading font-medium text-xl tracking-tight">
            {code ? formatFactoryCode(code) : <DetailValue className="h-6 w-32" />}
          </h3>
          <RecordStatusBadge section="slabs" status={view.status} />
        </div>
        <Separator />
        {hasOverview ? (
          <section aria-label="Slab overview" className="border bg-muted/30 p-4">
            {view.dimensions === "—" ? null : (
              <>
                <p className="text-muted-foreground text-xs">Slab dimensions</p>
                <p className="mt-1 font-heading font-medium text-xl tabular-nums">
                  <DetailValue className="h-7 w-40" pending={view.dimensions === undefined}>
                    {view.dimensions}
                  </DetailValue>
                </p>
              </>
            )}
            {overviewRows.length > 0 ? (
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t pt-3">
                {overviewRows.map(([label, value]) => (
                  <div className="flex min-w-0 flex-col gap-1" key={label}>
                    <dt className="text-muted-foreground text-xs">{label}</dt>
                    <dd className="wrap-break-word font-medium tabular-nums">
                      <DetailValue pending={value === undefined}>{value}</DetailValue>
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </section>
        ) : null}
        <DetailSection ariaLabel="Slab source" title="Source">
          <DetailRows rows={sourceRows} />
        </DetailSection>
        <DetailSection ariaLabel="Slab yield" title="Yield">
          <DetailRows rows={yieldRows} />
        </DetailSection>
        <DetailRows rows={otherRows} />
        <DetailNotes notes={view.notes} />
        {record ? (
          <RecordOperationLines
            heading="Consumption log"
            master={master}
            record={record}
            role={role}
            section="slabs"
          />
        ) : null}
      </div>
      <div className="erp-record-details-footer flex flex-wrap gap-2">
        {canEdit ? (
          <Button className="w-fit" onClick={onEdit} size="sm" variant="outline">
            <PencilIcon data-icon="inline-start" />
            Edit record
          </Button>
        ) : null}
        {extraActions}
      </div>
    </div>
  );
}

interface SlabDetailsSheetProps extends SlabDetailsProps {}

export function SlabDetailsSheet({
  extraActions,
  onEdit,
  readOnly,
  record,
  reference,
}: SlabDetailsSheetProps) {
  return (
    <BackDismissibleSheetContent className="erp-mobile-overlay erp-details-sheet">
      <SheetHeader>
        <SheetTitle>{sectionConfig.slabs.singular} details</SheetTitle>
      </SheetHeader>
      <div className="erp-details-content min-h-0 flex-1 overflow-y-auto p-5">
        <SlabDetails
          extraActions={extraActions}
          onEdit={onEdit}
          readOnly={readOnly}
          record={record}
          reference={reference}
        />
      </div>
    </BackDismissibleSheetContent>
  );
}
