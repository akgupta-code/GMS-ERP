"use client";

import {
  ArrowRightLeftIcon,
  LockKeyholeIcon,
  MoreHorizontalIcon,
  PackageCheckIcon,
  PencilIcon,
  RulerIcon,
  Trash2Icon,
} from "lucide-react";
import { type ReactNode, useCallback } from "react";
import { LotImageDialog } from "@/components/modals/lot-image-dialog";
import { useRole } from "@/components/providers/role-provider";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { DataAreaError } from "@/components/shared/data-area-error";
import {
  InventoryProductionCost,
  type InventoryProductionCostTotals,
} from "@/components/shared/inventory-production-cost";
import { RecordDetailFields } from "@/components/shared/record-detail-fields";
import { RecordOperationLines } from "@/components/shared/record-operation-lines";
import { RecordStatusBadge } from "@/components/shared/record-status-badge";
import { BackDismissibleSheetContent } from "@/components/sheets/shared/back-dismissible-sheet";
import { DetailFooter } from "@/components/sheets/shared/detail-footer";
import { type DetailRow, DetailRows, DetailValue } from "@/components/sheets/shared/detail-view";
import {
  type InventoryDimensionBreakdown,
  InventoryDimensionBreakdownTable,
} from "@/components/tables/inventory-dimension-breakdown-table";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useDraftMasters, useDraftRateSchedule } from "@/hooks/use-draft-masters";
import { useRecordDetailView } from "@/hooks/use-record-detail-view";
import { type FactoryRecord, sectionConfig } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import {
  LOT_DETAIL_SKELETON,
  type LotDetailView,
  lotDetailView,
} from "@/lib/factory/lot-detail-view";
import { recordDetailPreview, resolveRecordRowFlags } from "@/lib/factory/record-rows";
import { slabDimensionText } from "@/lib/factory/slab-dimensions";
import { type AccessRole, canDeleteRecord } from "@/lib/shell/access";
import { useLotDetail } from "@/queries/lots/use-lot-detail";
import { useLotImages } from "@/queries/lots/use-lot-images";
import type { LotDetail } from "@/types/lot-detail";
import type { RecordDetailsInput } from "@/types/record-details";
import { errorMessage } from "@/utils/error-message";
import { isLotFullyReserved } from "@/utils/lot-availability";

interface InventoryDetailsProps extends Omit<RecordDetailsInput, "section" | "onEdit"> {
  extraActions?: ReactNode;
  onDelete?: (record: FactoryRecord) => void;
  onEdit?: () => void;
  readOnly?: boolean;
  /** The lot's status when the sheet opens without its row; the row's own status wins. */
  status?: FactoryRecord["status"];
}

interface LotDetailGroupProps {
  rows: DetailRow[];
  slabCounts?: DetailRow[];
  title: string;
}

/** `getInventoryProductionCosts`' totals, from the server's figures. */
function productionCostTotals(detail: LotDetail): InventoryProductionCostTotals {
  const { stages } = detail;
  return {
    area: Number(detail.area),
    average: Number(detail.averageCost ?? 0),
    breakdown:
      detail.breakdownAvailable && stages
        ? {
            curing: Number(stages.curing),
            dressing: Number(stages.dressing),
            grinding: Number(stages.grinding),
            polishing: Number(stages.polishing),
            power: Number(stages.power),
            purchase: Number(stages.purchase),
            sawing: Number(stages.sawing),
            scrap: Number(stages.scrap),
            transport: Number(stages.transport),
          }
        : null,
    cost: Number(detail.productionCost ?? 0),
    count: detail.totalSlabs,
    remaining: {
      area: Number(detail.remainingArea ?? 0),
      count: detail.remainingCount ?? 0,
    },
  };
}

/** `getInventoryDimensionBreakdown`' result, from the server's grouped counts. */
function dimensionBreakdown(detail: LotDetail): InventoryDimensionBreakdown {
  let available = 0;
  let count = 0;
  const groups = detail.dimensions.map((group) => {
    const measured = group.length !== null && group.height !== null;
    const length = measured ? Number(group.length) : null;
    const height = measured ? Number(group.height) : null;
    available += group.available;
    count += group.count;
    return {
      available: group.available,
      count: group.count,
      dimensions: measured
        ? slabDimensionText({
            dimensionUnit: "in",
            length: String(length),
            width: String(height),
          })
        : "Not measured",
      height,
      key: measured ? `${length}:${height}` : "unmeasured",
      length,
    };
  });
  return { available, count, groups };
}

/** The members' collapsed codes: a pending bar, the collapsed list, or nothing when there are none. */
function SlabUins({ uins }: { uins?: string }) {
  if (uins === undefined) {
    return <DetailValue className="h-4 w-32" />;
  }
  if (!uins) {
    return null;
  }
  return (
    <details className="text-xs">
      <summary className="cursor-pointer py-2 font-semibold outline-offset-4 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring">
        View slab UINs
      </summary>
      <p className="wrap-break-word pt-2 text-muted-foreground">{uins}</p>
    </details>
  );
}

function LotDetailGroup({ rows, slabCounts = [], title }: LotDetailGroupProps) {
  if (rows.length === 0 && slabCounts.length === 0) {
    return null;
  }

  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h4 className="font-semibold text-sm">{title}</h4>
      <DetailRows rows={rows} />
      {slabCounts.length > 0 ? (
        <dl className="grid grid-cols-3 divide-x border text-center">
          {slabCounts.map(([label, value]) => (
            <div className="flex min-w-0 flex-col gap-1 p-3" key={label}>
              <dt className="text-muted-foreground text-xs">{label.replace(" slabs", "")}</dt>
              <dd className="font-medium tabular-nums">
                <DetailValue pending={value === undefined}>{value}</DetailValue>
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}

interface InventoryDetailsActionsProps {
  extraActions?: ReactNode;
  onDelete?: (record: FactoryRecord) => void;
  onEdit?: () => void;
  onMoveSlabs?: (record: FactoryRecord) => void;
  onStartMeasurement?: (record: FactoryRecord) => void;
  record: FactoryRecord;
  view: LotDetailView;
}

interface LotAvailabilityMessageProps {
  soldOut: boolean;
  status: FactoryRecord["status"];
}

function LotAvailabilityMessage({ soldOut, status }: LotAvailabilityMessageProps) {
  let message = status === "Reserved" ? "All slabs reserved" : "All remaining slabs reserved";
  if (soldOut) message = "Lot sold out";
  return (
    <div className="flex min-w-0 flex-1 items-center justify-center gap-2 py-2 text-muted-foreground md:flex-none">
      <span className="shrink-0">
        {soldOut ? (
          <PackageCheckIcon aria-hidden="true" className="size-4" />
        ) : (
          <LockKeyholeIcon aria-hidden="true" className="size-4" />
        )}
      </span>
      <p className="min-w-0 font-medium text-foreground text-sm leading-snug">{message}</p>
    </div>
  );
}

function hasAnyAction(extraActions: ReactNode, actions: boolean[]): boolean {
  return extraActions !== undefined || actions.some(Boolean);
}

/** The row's own flag (administrator and the server's leaf test) decides; null for every other reader. */
function removeAction(
  canDelete: boolean,
  onDelete: ((record: FactoryRecord) => void) | undefined,
  record: FactoryRecord,
  role: AccessRole
): (() => void) | null {
  return onDelete && canDeleteRecord(role) && canDelete ? () => onDelete(record) : null;
}

function InventoryDetailsActions({
  extraActions,
  onDelete,
  record,
  view,
  onEdit,
  onStartMeasurement,
  onMoveSlabs,
}: InventoryDetailsActionsProps) {
  const { role } = useRole();
  const moveSlabs = useCallback(() => onMoveSlabs?.(record), [onMoveSlabs, record]);
  const startMeasurement = useCallback(
    () => onStartMeasurement?.(record),
    [onStartMeasurement, record]
  );
  const isFullyReserved = isLotFullyReserved(record, [
    ["Available slabs", view.availableSlabs ?? ""],
    ["Reserved slabs", view.reservedSlabs ?? ""],
  ]);
  // Start measurement splits on the reservation counts, so it waits for them like any other field.
  const countsKnown = view.availableSlabs !== undefined && view.reservedSlabs !== undefined;
  // The row carries its own flags, so the sheet never reads the provider's record set.
  const {
    canDelete,
    canEdit,
    canMoveSlabs: canMove,
    canStartMeasurement: canStart,
  } = resolveRecordRowFlags({ record, role, section: "lots" });
  const canStartMeasurement =
    canStart && countsKnown && !isFullyReserved && Boolean(onStartMeasurement);
  const isSoldOut = record.status === "Sold" && Boolean(onStartMeasurement);
  const showReserved = countsKnown && isFullyReserved && Boolean(onStartMeasurement);
  const canMoveSlabs = Boolean(onMoveSlabs && canMove);
  const removeRecord = removeAction(canDelete, onDelete, record, role);
  // The move itself needs the detail's count; until it lands the entry stays disabled.
  const moveDisabled = view.movableCount === undefined || view.movableCount === 0;

  if (
    !hasAnyAction(extraActions, [
      canStartMeasurement,
      isSoldOut,
      showReserved,
      canMoveSlabs,
      canEdit,
      removeRecord !== null,
    ])
  ) {
    return null;
  }

  return (
    <div className="erp-record-details-footer">
      <div className="erp-details-action-row flex w-full min-w-0 items-center justify-end gap-2">
        {canStartMeasurement ? (
          <Button className="erp-details-primary-action" onClick={startMeasurement} size="sm">
            <RulerIcon data-icon="inline-start" />
            Start measurement
          </Button>
        ) : null}
        {isSoldOut || showReserved ? (
          <LotAvailabilityMessage soldOut={isSoldOut} status={record.status} />
        ) : null}
        {removeRecord ? (
          <Button className="w-fit" onClick={removeRecord} size="sm" variant="destructive">
            <Trash2Icon data-icon="inline-start" />
            Delete record
          </Button>
        ) : null}
        {canMoveSlabs || canEdit ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  aria-label={`More actions for ${formatFactoryCode(record.id)}`}
                  className="erp-details-menu-action"
                  size="icon-sm"
                  variant="outline"
                />
              }
            >
              <MoreHorizontalIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="erp-mobile-menu" side="top">
              <DropdownMenuGroup>
                {canMoveSlabs ? (
                  <DropdownMenuItem disabled={moveDisabled} onClick={moveSlabs}>
                    <ArrowRightLeftIcon aria-hidden="true" />
                    Move slabs
                  </DropdownMenuItem>
                ) : null}
                {canEdit && onEdit ? (
                  <DropdownMenuItem onClick={onEdit}>
                    <PencilIcon aria-hidden="true" />
                    Edit record
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
        {extraActions}
      </div>
    </div>
  );
}

function InventoryDetails({
  extraActions,
  onDelete,
  record,
  reference,
  onEdit,
  onStartMeasurement,
  onMoveSlabs,
  readOnly = false,
  status,
}: InventoryDetailsProps) {
  const { role } = useRole();
  const rateSchedule = useDraftRateSchedule("lots", record?.operation);
  const master = useDraftMasters("lots", record?.operation, undefined, rateSchedule.data);
  const userId = useSessionUserId();
  const code = reference ?? record?.id;
  const badgeStatus = record?.status ?? status;
  const detailQuery = useLotDetail(userId, code);
  const { refetch } = detailQuery;
  const retry = useCallback(async () => {
    await refetch();
  }, [refetch]);
  // Image bodies arrive from this lot's own read; the list and table carry only a count.
  const { data: lotImagesData } = useLotImages(userId, code ?? "");
  const detail = detailQuery.data;
  const preview = record ? recordDetailPreview<LotDetailView>(record) : undefined;
  const view =
    useRecordDetailView({ preview, query: detailQuery, toView: lotDetailView }) ??
    LOT_DETAIL_SKELETON;
  // The lot's name, quarry and stockyard date print their `—` line, as they always have.
  const overviewRows: DetailRow[] = [
    ["Lot Name", view.name, true],
    ["Source quarry", view.sourceQuarry, true],
    ["Cumulative sq. ft.", view.cumulativeArea],
  ];
  const slabCounts: DetailRow[] = [
    ["Total slabs", view.totalSlabs],
    ["Available slabs", view.availableSlabs],
    ["Reserved slabs", view.reservedSlabs],
  ];
  const storageRows: DetailRow[] = [["Moved to stockyard", view.stockedAt, true]];
  const pricingRows: DetailRow[] = [["Quoted price / sq. ft.", view.quotedPrice]];
  const lotImages = lotImagesData ?? [];

  return (
    <div className="erp-record-details flex flex-col gap-6">
      <div className="erp-record-details-body flex flex-col gap-6">
        <div className="erp-record-details-heading flex items-center justify-between gap-3">
          <h3 className="min-w-0 break-all font-heading font-medium text-xl tracking-tight">
            {code ? formatFactoryCode(code) : <DetailValue className="h-6 w-32" />}
          </h3>
          {badgeStatus ? <RecordStatusBadge section="lots" status={badgeStatus} /> : null}
        </div>
        <Separator />
        {detailQuery.error ? (
          <DataAreaError
            message={errorMessage(detailQuery.error, "The lot could not be loaded.")}
            onRetry={retry}
          />
        ) : null}
        <LotDetailGroup rows={overviewRows} slabCounts={slabCounts} title="Lot overview" />
        <LotDetailGroup rows={storageRows} title="Stockyard" />
        <LotDetailGroup rows={pricingRows} title="Reference pricing" />
        {role === "admin" && detail ? (
          <>
            <InventoryProductionCost
              admissions={detail.admissions}
              showRemaining
              totals={productionCostTotals(detail)}
            />
            <Separator />
          </>
        ) : null}
        <SlabUins uins={view.slabUins} />
        <RecordDetailFields fields={[]} notes={view.notes} />
        {lotImages.length ? (
          <section aria-label="Images" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h4 className="font-semibold text-sm">Images</h4>
              <span className="text-muted-foreground text-xs tabular-nums">{lotImages.length}</span>
            </div>
            <ul className="flex flex-col gap-3">
              {lotImages.map((image) => (
                <li className="min-w-0 overflow-hidden border bg-card" key={image.id}>
                  <LotImageDialog image={image} images={lotImages} />
                  <div className="flex min-w-0 flex-col gap-1.5 p-3">
                    <p className="truncate font-medium text-sm" title={image.name}>
                      {image.name}
                    </p>
                    {image.note ? (
                      <p className="min-w-0 whitespace-pre-wrap break-words text-muted-foreground text-sm">
                        {image.note}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {detail ? (
          <InventoryDimensionBreakdownTable breakdown={dimensionBreakdown(detail)} />
        ) : null}
        {record ? (
          <RecordOperationLines
            heading="Consumption log"
            master={master}
            record={record}
            role={role}
            section="lots"
          />
        ) : null}
      </div>
      {record && !readOnly ? (
        <InventoryDetailsActions
          extraActions={extraActions}
          onDelete={onDelete}
          onEdit={onEdit}
          onMoveSlabs={onMoveSlabs}
          onStartMeasurement={onStartMeasurement}
          record={record}
          view={view}
        />
      ) : (
        <DetailFooter extraActions={extraActions} />
      )}
    </div>
  );
}

interface InventoryDetailsSheetProps extends InventoryDetailsProps {}

export function InventoryDetailsSheet({
  extraActions,
  onDelete,
  record,
  reference,
  onEdit,
  onStartMeasurement,
  onMoveSlabs,
  readOnly,
  status,
}: InventoryDetailsSheetProps) {
  return (
    <BackDismissibleSheetContent className="erp-mobile-overlay erp-details-sheet">
      <SheetHeader>
        <SheetTitle>{sectionConfig.lots.singular} details</SheetTitle>
      </SheetHeader>
      <div className="erp-details-content min-h-0 flex-1 overflow-y-auto p-5">
        <InventoryDetails
          extraActions={extraActions}
          onDelete={onDelete}
          onEdit={onEdit}
          onMoveSlabs={onMoveSlabs}
          onStartMeasurement={onStartMeasurement}
          readOnly={readOnly}
          record={record}
          reference={reference}
          status={status}
        />
      </div>
    </BackDismissibleSheetContent>
  );
}
