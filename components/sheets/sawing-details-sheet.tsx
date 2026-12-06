"use client";

import { PencilIcon, Trash2Icon } from "lucide-react";
import type { ReactNode } from "react";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { RecordOperationLines } from "@/components/shared/record-operation-lines";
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
import { useDraftMasters, useDraftRateSchedule } from "@/hooks/use-draft-masters";
import { useRecordDetailView } from "@/hooks/use-record-detail-view";
import { type FactoryRecord, sectionConfig } from "@/lib/factory/data";
import { formatFactoryCode, formatSlabUinList } from "@/lib/factory/factory-codes";
import { recordDetailPreview, resolveRecordRowFlags } from "@/lib/factory/record-rows";
import {
  SAWING_DETAIL_SKELETON,
  type SawingDetailView,
  sawingDetailView,
} from "@/lib/factory/sawing-detail-view";
import { type AccessRole, canDeleteRecord } from "@/lib/shell/access";
import { useSawingDetail } from "@/queries/sawing/use-sawing-detail";
import type { RecordDetailsInput } from "@/types/record-details";
import { pluralize } from "@/utils/pluralize";

interface SawingDetailsProps extends Omit<RecordDetailsInput, "section" | "onEdit"> {
  extraActions?: ReactNode;
  onDelete?: (record: FactoryRecord) => void;
  onEdit?: () => void;
  readOnly?: boolean;
}

interface SawingCostProps {
  cost?: string;
  role: AccessRole;
  tariff?: string;
}

/** The admin-only cost card: its figures arrive with the detail read, its mask is `—`. */
function SawingCost({ cost, role, tariff }: SawingCostProps) {
  if (role !== "admin" || cost === "—") {
    return null;
  }
  return (
    <section aria-label="Sawing cost" className="border bg-muted/30 p-4">
      <p className="text-muted-foreground text-xs">Sawing cost</p>
      <p className="mt-1 font-heading font-medium text-2xl tabular-nums">
        <DetailValue className="h-8 w-32" pending={cost === undefined}>
          {cost}
        </DetailValue>
      </p>
      <p className="mt-1 text-muted-foreground text-xs">
        <DetailValue pending={tariff === undefined}>{tariff}</DetailValue>
      </p>
    </section>
  );
}

/** The generated slabs, listed behind their disclosure; hidden once the detail reports none. */
function SawingSlabCodes({ codes }: { codes?: string[] }) {
  if (codes?.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-2">
      <h4 className="font-semibold text-sm">
        <DetailValue className="h-4 w-32" pending={codes === undefined}>
          {codes === undefined ? null : `${pluralize(codes.length, "slab")} generated`}
        </DetailValue>
      </h4>
      <details className="text-xs">
        <summary className="cursor-pointer py-2 text-muted-foreground">View slab UINs</summary>
        <p className="break-all border bg-muted/20 p-3 font-mono">
          <DetailValue className="h-4 w-full" pending={codes === undefined}>
            {codes === undefined ? null : formatSlabUinList(codes)}
          </DetailValue>
        </p>
      </details>
    </div>
  );
}

function SawingDetails({
  extraActions,
  onDelete,
  onEdit,
  readOnly = false,
  record,
  reference,
}: SawingDetailsProps) {
  const { role } = useRole();
  const rateSchedule = useDraftRateSchedule("sawing", record?.operation);
  const master = useDraftMasters("sawing", record?.operation, undefined, rateSchedule.data);
  const userId = useSessionUserId();
  const code = reference ?? record?.id;
  const detailQuery = useSawingDetail(userId, code);
  const preview = record ? recordDetailPreview<SawingDetailView>(record) : undefined;
  const view =
    useRecordDetailView({ preview, query: detailQuery, toView: sawingDetailView }) ??
    SAWING_DETAIL_SKELETON;
  const flags = record ? resolveRecordRowFlags({ record, role, section: "sawing" }) : null;
  const canEdit = flags?.canEdit ?? false;
  // The sheet opened from a row: the row's own flag (admin and the server's leaf test) decides.
  const removeRecord =
    !readOnly && record && onDelete && canDeleteRecord(role) && flags?.canDelete === true
      ? () => onDelete(record)
      : null;
  const runRows: DetailRow[] = [
    ["Sawing machine", view.machine],
    ["Sawing IN", view.sawedIn],
    ["Sawing OUT", view.sawedOut],
    ["Slab thickness", view.thickness],
    ["Saw kerf", view.kerf],
    ["Duration", view.duration],
  ];
  const sourceRows: DetailRow[] = [
    ["Dressed piece", view.dressedPiece],
    ["Block dimensions", view.blockDimensions],
    ["Source slab dimensions", view.sourceSlabDimensions],
  ];
  const outputRows: DetailRow[] = [
    ["Slab dimensions", view.slabDimensions],
    ["Output / ideal", view.outputCount],
    ["Output area", view.outputArea],
    ["Input volume", view.inputVolume],
    ["Output volume", view.outputVolume],
    ["Dimensional wastage", view.dimensionalWastage],
    ["Other sawing loss", view.otherLoss],
    ["Total wastage", view.totalWastage],
  ];

  return (
    <div className="erp-record-details flex flex-col gap-6">
      <div className="erp-record-details-body flex flex-col gap-6">
        <div className="erp-record-details-heading flex flex-col gap-2">
          <h3 className="font-heading font-medium text-xl tracking-tight">
            {code ? formatFactoryCode(code) : <DetailValue className="h-6 w-32" />}
          </h3>
        </div>
        <Separator />
        <DetailSection ariaLabel="Sawing run details" title="Sawing run">
          <DetailRows rows={runRows} />
        </DetailSection>
        <DetailSection ariaLabel="Source details" title="Source">
          <DetailRows rows={sourceRows} />
        </DetailSection>
        <DetailSection ariaLabel="Output details" title="Output">
          <DetailRows rows={outputRows} />
        </DetailSection>
        <SawingCost cost={view.sawingCost} role={role} tariff={view.sawingTariff} />
        <DetailNotes notes={view.notes} />
        {record ? (
          <RecordOperationLines
            heading="Consumption log"
            master={master}
            record={record}
            role={role}
            section="sawing"
          />
        ) : null}
        <SawingSlabCodes codes={view.slabCodes} />
      </div>
      <DetailFooter extraActions={extraActions}>
        {!readOnly && onEdit && canEdit ? (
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

interface SawingDetailsSheetProps extends SawingDetailsProps {}

export function SawingDetailsSheet({
  extraActions,
  onDelete,
  onEdit,
  readOnly,
  record,
  reference,
}: SawingDetailsSheetProps) {
  return (
    <BackDismissibleSheetContent className="erp-mobile-overlay erp-details-sheet">
      <SheetHeader>
        <SheetTitle>{sectionConfig.sawing.singular} details</SheetTitle>
      </SheetHeader>
      <div className="erp-details-content min-h-0 flex-1 overflow-y-auto p-5">
        <SawingDetails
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
