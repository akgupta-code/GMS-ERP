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
import {
  DRESSING_DETAIL_SKELETON,
  type DressingDetailView,
  dressingDetailView,
} from "@/lib/factory/dressing-detail-view";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { money } from "@/lib/factory/factory-operations";
import { recordDetailPreview, resolveRecordRowFlags } from "@/lib/factory/record-rows";
import { canDeleteRecord } from "@/lib/shell/access";
import { useDressingDetail } from "@/queries/dressing/use-dressing-detail";
import type { RecordDetailsInput } from "@/types/record-details";
import { pluralize } from "@/utils/pluralize";

interface DressingDetailsProps extends Omit<RecordDetailsInput, "section" | "onEdit"> {
  extraActions?: ReactNode;
  onDelete?: (record: FactoryRecord) => void;
  onEdit?: () => void;
  readOnly?: boolean;
}

const PENDING_OUTPUT_ROWS = ["pending-1", "pending-2"];

function SourceRows({ view }: { view: DressingDetailView }) {
  const rows: DetailRow[] = [
    ["Parent block", view.parentBlock],
    ...(view.originalDimensions === undefined || view.originalDimensions !== view.inputDimensions
      ? ([["Original dimensions", view.originalDimensions]] as DetailRow[])
      : []),
    ["Input piece", view.inputPiece],
    ["Input dressing", view.inputDressing],
    ["Input dimensions", view.inputDimensions],
    ["Input volume", view.inputVolume],
  ];
  return <DetailRows rows={rows} />;
}

function CutGroups({ view }: { view: DressingDetailView }) {
  const { role } = useRole();
  return (
    <dl className="erp-detail-values mt-1 flex flex-col divide-y divide-border text-xs">
      {view.cutGroups === undefined ? (
        <div className="flex items-baseline justify-between gap-4 py-3">
          <dt className="shrink-0 text-muted-foreground">
            <Skeleton aria-hidden="true" className="h-4 w-24" />
          </dt>
          <dd className="shrink-0 text-right">
            <Skeleton aria-hidden="true" className="h-4 w-20" />
          </dd>
        </div>
      ) : (
        view.cutGroups.map(({ count, cost, machine }) => (
          <div className="flex items-baseline justify-between gap-4 py-3" key={machine}>
            <dt className="wrap-break-word min-w-0 text-muted-foreground">{machine}</dt>
            <dd className="shrink-0 text-right tabular-nums">
              <DetailValue
                pending={count === undefined || (role === "admin" && cost === undefined)}
              >
                {count === undefined ? "" : pluralize(count, "cut")}
                {role === "admin" ? ` · ${money(cost ?? 0)}` : ""}
              </DetailValue>
            </dd>
          </div>
        ))
      )}
    </dl>
  );
}

function OutputPieces({ view }: { view: DressingDetailView }) {
  if (view.outputRows?.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-3">
      <h4 className="font-semibold">Output pieces</h4>
      {view.outputRows === undefined
        ? PENDING_OUTPUT_ROWS.map((key) => (
            <div
              className="flex items-baseline justify-between gap-4 border-b py-3 text-xs last:border-b-0"
              key={key}
            >
              <Skeleton aria-hidden="true" className="h-4 w-32" />
              <Skeleton aria-hidden="true" className="h-4 w-24" />
            </div>
          ))
        : view.outputRows.map((output) => (
            <div
              className="flex items-baseline justify-between gap-4 border-b py-3 text-xs last:border-b-0"
              key={output.code}
            >
              <span className="min-w-0 break-all font-mono">{output.code}</span>
              <span className="shrink-0 text-right text-muted-foreground tabular-nums">
                {output.dimensions}
              </span>
            </div>
          ))}
    </div>
  );
}

function DressingDetails({
  extraActions,
  onDelete,
  onEdit,
  readOnly = false,
  record,
  reference,
}: DressingDetailsProps) {
  const { role } = useRole();
  const userId = useSessionUserId();
  const code = reference ?? record?.id;
  const detailQuery = useDressingDetail(userId, code);
  const preview = record ? recordDetailPreview<DressingDetailView>(record) : undefined;
  const view =
    useRecordDetailView({ preview, query: detailQuery, toView: dressingDetailView }) ??
    DRESSING_DETAIL_SKELETON;
  const yieldRows: DetailRow[] = [
    ["Original volume", view.originalVolume],
    ["Dressed volume", view.dressedVolume],
    ["Dressing wastage", view.wastage],
    ["Dressing cost", view.dressingCost],
  ];
  const flags = record ? resolveRecordRowFlags({ record, role, section: "pieces" }) : null;
  const canEdit = flags?.canEdit ?? false;
  // The sheet opened from a row: the row's own flag (admin and the server's leaf test) decides.
  const removeRecord =
    !readOnly && record && onDelete && canDeleteRecord(role) && flags?.canDelete === true
      ? () => onDelete(record)
      : null;

  return (
    <div className="erp-record-details flex flex-col gap-6">
      <div className="erp-record-details-body flex flex-col gap-6">
        <div className="erp-record-details-heading flex flex-col gap-2">
          <h3 className="font-heading font-medium text-xl tracking-tight">
            {code ? formatFactoryCode(code) : <DetailValue className="h-6 w-32" />}
          </h3>
          {view.dressedAt === "—" ? null : (
            <p className="text-muted-foreground text-xs">
              <DetailValue pending={view.dressedAt === undefined}>
                Dressing · {view.dressedAt}
              </DetailValue>
            </p>
          )}
        </div>
        <Separator />
        <DetailSection ariaLabel="Source details" title="Source">
          <SourceRows view={view} />
        </DetailSection>
        <DetailSection ariaLabel="Dressing details" title="Dressing">
          <CutGroups view={view} />
        </DetailSection>
        <DetailSection ariaLabel="Yield details" title="Yield">
          <DetailRows rows={yieldRows} />
        </DetailSection>
        <DetailNotes notes={view.notes} />
        <OutputPieces view={view} />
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

interface DressingDetailsSheetProps extends DressingDetailsProps {}

// The dressing workspace owns the history-aware sheet root.
export function DressingDetailsSheet({
  extraActions,
  onDelete,
  onEdit,
  readOnly,
  record,
  reference,
}: DressingDetailsSheetProps) {
  return (
    <BackDismissibleSheetContent className="erp-mobile-overlay erp-details-sheet">
      <SheetHeader>
        <SheetTitle>{sectionConfig.pieces.singular} details</SheetTitle>
      </SheetHeader>
      <div className="erp-details-content min-h-0 flex-1 overflow-y-auto p-5">
        <DressingDetails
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
