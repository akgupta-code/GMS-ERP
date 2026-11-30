"use client";

import type { MouseEvent } from "react";
import { useMemo } from "react";
import { useRole } from "@/components/providers/role-provider";
import { RecordStatusBadge } from "@/components/shared/record-status-badge";
import { DispatchBookingAction } from "@/components/tables/shared/dispatch-booking-action";
import { PurchaseGroupStrip } from "@/components/tables/shared/purchase-group-strip";
import { RecordEmptyState } from "@/components/tables/shared/record-empty-state";
import { MobileTablePagination } from "@/components/tables/shared/table-pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RECORD_SECTION_CONFIG } from "@/constants/record-sections";
import type { FactoryRecord } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import {
  getPurchaseFocusState,
  getPurchaseGroupLabel,
  type PurchaseRecordGroup,
} from "@/lib/factory/purchase-record-groups";
import {
  recordRowDispatch,
  recordRowSummary,
  resolveRecordRowFlags,
} from "@/lib/factory/record-rows";
import { formatTableRecordDate, type RecordSection } from "@/lib/factory/record-sections";
import { cn } from "@/lib/utils";
import type {
  RecordRowCapabilities,
  RecordRowDispatchState,
  RecordRowMobileSummary,
} from "@/types/record-rows";
import { pluralNoun } from "@/utils/pluralize";

interface MobileRecordListProps {
  focusedPurchaseId: string | null;
  hasActiveFilters?: boolean;
  hasRecords: boolean;
  onClearFilters: () => void;
  onDispatch?: (record: FactoryRecord) => void;
  onNextPage: () => void;
  onPreviousPage: () => void;
  onPurchaseToggle: (event: MouseEvent<HTMLButtonElement>) => void;
  onSelect: (event: MouseEvent<HTMLElement>) => void;
  page: number;
  pages: number;
  purchaseGroups?: PurchaseRecordGroup[];
  records: FactoryRecord[];
  section: RecordSection;
  selectedId: string | null;
}

/** What one row paints, read from the row's own data. */
interface MobileRowData {
  dispatch: RecordRowDispatchState | null;
  flags: Required<RecordRowCapabilities>;
  summary: RecordRowMobileSummary | undefined;
}

interface MobileLotSummaryProps {
  summary: Extract<RecordRowMobileSummary, { kind: "lot" }>;
}

function MobileLotSummary({ summary }: MobileLotSummaryProps) {
  return (
    <>
      <span className="erp-record-line">
        <span className="erp-record-quantity">{summary.available} available</span>
        <span className="erp-record-quantity">{summary.area} sq. ft.</span>
      </span>
      <span className="erp-record-line erp-record-meta">
        <span>
          {summary.reserved} reserved · {summary.total} total {pluralNoun(summary.total, "slab")}
        </span>
      </span>
      <span className="erp-record-line erp-record-meta">
        <span>Reference rate / sq. ft.</span>
        <span className="tabular-nums">{summary.quotedPrice}</span>
      </span>
    </>
  );
}

interface MobileBookingSummaryProps {
  summary: Extract<RecordRowMobileSummary, { kind: "booking" }>;
}

function MobileBookingSummary({ summary }: MobileBookingSummaryProps) {
  return (
    <>
      <span className="erp-record-line">
        <span className="erp-record-quantity">{summary.remaining} remaining</span>
        <span className="erp-record-meta">{summary.dispatched} dispatched</span>
      </span>
      <span className="erp-record-line erp-record-meta">
        <span>Remaining billed area</span>
        <span className="tabular-nums">{summary.remainingArea} sq. ft.</span>
      </span>
      {summary.readiness ? (
        <span className="erp-record-line">
          <Badge variant={summary.readiness.canDispatch ? "secondary" : "outline"}>
            {summary.readiness.label}
          </Badge>
        </span>
      ) : null}
    </>
  );
}

interface MobileRecordSummaryProps {
  summary: RecordRowMobileSummary | undefined;
}

function MobileRecordSummary({ summary }: MobileRecordSummaryProps) {
  if (!summary) return null;
  if (summary.kind === "lot") return <MobileLotSummary summary={summary} />;
  if (summary.kind === "booking") return <MobileBookingSummary summary={summary} />;
  return (
    <span className="erp-record-line erp-record-meta">
      <span className="min-w-0 truncate">{summary.text}</span>
      {summary.meta === undefined ? null : <span>{summary.meta}</span>}
    </span>
  );
}

interface MobileRecordQuantityProps {
  hasSummary: boolean;
  record: FactoryRecord;
  section: RecordSection;
}

function MobileRecordQuantity({ hasSummary, record, section }: MobileRecordQuantityProps) {
  if (hasSummary) return null;
  const config = RECORD_SECTION_CONFIG[section];
  const lumpSum = section === "blocks" && record.operation?.values.unit === "Lump sum";
  const noun = pluralNoun(
    record.quantity,
    config.quantitySingular,
    config.quantityLabel.toLowerCase()
  );
  return (
    <span className="erp-record-quantity">
      {lumpSum ? (
        "Lump sum"
      ) : (
        <>
          {record.quantity}
          <span> {noun}</span>
        </>
      )}
    </span>
  );
}

interface MobileRecordRowProps {
  config: (typeof RECORD_SECTION_CONFIG)[RecordSection];
  data: MobileRowData | undefined;
  onDispatch?: (record: FactoryRecord) => void;
  onSelect: (event: MouseEvent<HTMLElement>) => void;
  record: FactoryRecord;
  section: RecordSection;
  selectedId: string | null;
}

function MobileRecordRow({
  config,
  data,
  onDispatch,
  onSelect,
  record,
  section,
  selectedId,
}: MobileRecordRowProps) {
  const summary = data?.summary;
  const lotName = record.operation?.values.lotName?.trim();
  return (
    <li>
      <Button
        aria-label={`View ${config.singular.toLowerCase()} ${formatFactoryCode(record.id)}`}
        className="erp-record-row"
        data-record={record.id}
        data-state={selectedId === record.id ? "selected" : undefined}
        onClick={onSelect}
        variant="ghost"
      >
        <span className="erp-record-line">
          <span className="flex min-w-0 flex-col gap-1">
            {section === "lots" && lotName ? (
              <span className="erp-record-material">{lotName}</span>
            ) : null}
            <span className="erp-record-reference">{formatFactoryCode(record.id)}</span>
          </span>
          {config.statuses.length > 0 && (
            <RecordStatusBadge
              section={section}
              status={data?.flags.reserved ? "Reserved" : record.status}
            />
          )}
        </span>
        <span className="erp-record-line">
          <span className="erp-record-material">{record.material}</span>
          <MobileRecordQuantity
            hasSummary={summary?.kind === "lot" || summary?.kind === "booking"}
            record={record}
            section={section}
          />
        </span>
        <span className="erp-record-line erp-record-meta">
          {section !== "lots" && section !== "slabs" ? (
            <span className="erp-record-party">{record.party}</span>
          ) : null}
          <span className="erp-record-date">{formatTableRecordDate(section, record)}</span>
        </span>
        <MobileRecordSummary summary={summary} />
      </Button>
      {section === "dispatches" && onDispatch && data?.dispatch ? (
        <div className="erp-record-row-actions flex justify-end px-4 pb-3">
          <DispatchBookingAction dispatch={data.dispatch} onDispatch={onDispatch} record={record} />
        </div>
      ) : null}
    </li>
  );
}

export function MobileRecordList({
  focusedPurchaseId,
  hasActiveFilters,
  hasRecords,
  records,
  section,
  selectedId,
  onSelect,
  onDispatch,
  onClearFilters,
  page,
  pages,
  purchaseGroups,
  onPreviousPage,
  onPurchaseToggle,
  onNextPage,
}: MobileRecordListProps) {
  const { role } = useRole();
  const config = RECORD_SECTION_CONFIG[section];
  const groups: PurchaseRecordGroup[] = purchaseGroups ?? [
    { id: section, records, totalCount: records.length },
  ];
  const rowData = useMemo(() => {
    const data = new Map<string, MobileRowData>();
    for (const record of records) {
      data.set(record.id, {
        dispatch: recordRowDispatch({ record }),
        flags: resolveRecordRowFlags({ record, role, section }),
        summary: recordRowSummary({ record, role, section }),
      });
    }
    return data;
  }, [records, role, section]);

  return (
    <div className="erp-mobile-only erp-mobile-records">
      {records.length > 0 ? (
        <div className={cn("flex flex-col", purchaseGroups && "erp-mobile-purchase-list")}>
          {groups.map((group) => (
            <div
              className={cn(purchaseGroups && "erp-mobile-purchase-group")}
              data-purchase-focus={getPurchaseFocusState(group.id, focusedPurchaseId)}
              key={group.id}
            >
              {Boolean(purchaseGroups) && (
                <div className="erp-mobile-purchase-strip">
                  <PurchaseGroupStrip
                    group={group}
                    isActive={focusedPurchaseId === group.id}
                    onToggle={onPurchaseToggle}
                  />
                </div>
              )}
              <ul
                aria-label={
                  purchaseGroups ? getPurchaseGroupLabel(group) : `${config.label} records`
                }
                className="erp-record-list"
              >
                {group.records.map((record) => (
                  <MobileRecordRow
                    config={config}
                    data={rowData.get(record.id)}
                    key={record.id}
                    onDispatch={onDispatch}
                    onSelect={onSelect}
                    record={record}
                    section={section}
                    selectedId={selectedId}
                  />
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <RecordEmptyState
          hasActiveFilters={hasActiveFilters}
          hasRecords={hasRecords}
          onClearFilters={onClearFilters}
          section={section}
        />
      )}
      <MobileTablePagination
        onNextPage={onNextPage}
        onPreviousPage={onPreviousPage}
        page={page}
        pages={pages}
      />
    </div>
  );
}
