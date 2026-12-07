"use client";

import type { ReactNode } from "react";
import { SlabReferenceList } from "@/components/shared/slab-reference-list";
import { RecordEmptyState } from "@/components/tables/shared/record-empty-state";
import { MobileTablePagination } from "@/components/tables/shared/table-pagination";
import { decimal } from "@/lib/factory/factory-operations";
import type { ScrapEntry } from "@/types/scrap";
import { formatCompactDisplayDateTime, formatDisplayDateTime } from "@/utils/format-date";
import { formatCost } from "@/utils/format-money";

/** The area an entry scrapped: the sum of its slabs' full areas. */
export function scrapEntryArea(entry: ScrapEntry): number {
  return entry.items.reduce((sum, item) => sum + Number(item.area), 0);
}

/** The distinct stages of an entry's slabs, joined for one line. */
export function scrapEntryStages(entry: ScrapEntry): string {
  return [...new Set(entry.items.map((item) => item.stage))].join(", ");
}

interface ScrapHistoryMobileListProps {
  entries: ScrapEntry[];
  hasActiveFilters: boolean;
  /** The cost not recovered by an entry; omitted where the member may not see costs. */
  notRecoveredOf?: (entry: ScrapEntry) => number;
  onClearFilters: () => void;
  onNextPage: () => void;
  onPreviousPage: () => void;
  page: number;
  pages: number;
  /** The row's menu; omitted where the member cannot act on it. */
  renderActions?: (entry: ScrapEntry) => ReactNode;
}

/** The phone list of recorded scrap: date, stage, area and reason, with the slab references expanding. */
export function ScrapHistoryMobileList({
  entries,
  hasActiveFilters,
  onClearFilters,
  onNextPage,
  onPreviousPage,
  page,
  pages,
  notRecoveredOf,
  renderActions,
}: ScrapHistoryMobileListProps) {
  return (
    <div className="erp-mobile-only erp-mobile-records">
      {entries.length > 0 ? (
        <ul aria-label="Recorded scrap history" className="erp-record-list">
          {entries.map((entry) => {
            const actions = renderActions?.(entry);
            const lost = notRecoveredOf?.(entry) ?? 0;
            return (
              <li key={entry.scrapId}>
                <div className="erp-record-row">
                  <span className="erp-record-line">
                    <time
                      className="erp-record-reference"
                      dateTime={entry.createdAt}
                      title={formatDisplayDateTime(entry.createdAt)}
                    >
                      {formatCompactDisplayDateTime(entry.createdAt)}
                    </time>
                    <span className="erp-record-meta">
                      {entry.createdByRole} · SCR-{entry.number}
                    </span>
                  </span>
                  <span className="erp-record-line">
                    <span className="erp-record-material">{scrapEntryStages(entry)}</span>
                    <span className="erp-record-quantity">
                      {decimal(scrapEntryArea(entry))} sq. ft.
                    </span>
                  </span>
                  {entry.processingCode ? (
                    <span className="erp-record-meta">Stopped at {entry.processingCode}</span>
                  ) : null}
                  {lost > 0 ? (
                    <span className="erp-record-meta">Cost not recovered {formatCost(lost)}</span>
                  ) : null}
                  <div className="min-w-0">
                    <SlabReferenceList ids={entry.items.map((item) => item.slabCode)} />
                  </div>
                  <span className="erp-record-meta wrap-break-word whitespace-normal">
                    {entry.reason}
                  </span>
                </div>
                {actions ? (
                  <div className="erp-record-row-actions flex justify-end pb-3">{actions}</div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <RecordEmptyState
          copy={{
            filteredTitle: "No matching scrap history.",
            title: "No scrap history recorded yet.",
          }}
          hasActiveFilters={hasActiveFilters}
          hasRecords={hasActiveFilters}
          onClearFilters={onClearFilters}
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
