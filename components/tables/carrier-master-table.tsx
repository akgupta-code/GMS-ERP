"use client";

import { useCallback } from "react";
import { useMasterData } from "@/components/providers/master-data-provider";
import { Table, TableRow } from "@/components/tables/shared/customizable-table";
import { MasterActions } from "@/components/tables/shared/master-actions";
import { MasterEmptyState } from "@/components/tables/shared/master-empty-state";
import { MasterMobileBody } from "@/components/tables/shared/master-mobile-body";
import { MasterTableBody } from "@/components/tables/shared/master-table-body";
import { SortableTableHead } from "@/components/tables/shared/sortable-table-head";
import {
  MobileTablePagination,
  TablePagination,
} from "@/components/tables/shared/table-pagination";
import { TableCaption, TableCell, TableHead, TableHeader } from "@/components/ui/table";
import { masterConfig, masterFieldText, masterRecordLabel } from "@/lib/masters/master-data";
import { cn } from "@/lib/utils";
import type { MasterTableInput } from "@/types/master-table";

interface CarrierMasterTableProps extends MasterTableInput {}

export function CarrierMasterTable({
  data,
  loadError = null,
  loading = false,
  onDelete,
  onEdit,
  onJumpToPage,
  onNextPage,
  onPageSizeChange,
  onPreviousPage,
  onRetry,
  onToggleSort,
  page,
  pages,
  pageSize,
  query,
  recordCount,
  search,
  sort,
  start,
  visible,
}: CarrierMasterTableProps) {
  const config = masterConfig.carriers;
  const source = useMasterData();
  const sourceRetry = useCallback(() => source.retry("carriers"), [source]);
  const retry = onRetry ?? sourceRetry;
  const columns = config.fields.length + 1;
  return (
    <>
      <div className="erp-desktop-only flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border bg-card [&>[data-slot=table-container]]:min-h-0 [&>[data-slot=table-container]]:flex-1 [&>[data-slot=table-container]]:overflow-auto">
        <Table tableId="carrier-master-table">
          <TableCaption className="sr-only">{config.label}</TableCaption>
          <TableHeader className="sticky top-0 z-20 bg-muted shadow-[0_1px_0_var(--border)]">
            <TableRow>
              {config.fields.map((field, index) => (
                <SortableTableHead
                  align={field.type === "number" ? "right" : "left"}
                  className={cn("min-w-36", index === 0 && "pl-4")}
                  data-column-id={field.key}
                  data-column-label={field.label}
                  direction={sort?.id === field.key ? sort.direction : undefined}
                  key={field.key}
                  label={field.label}
                  onSort={onToggleSort}
                  sortKey={field.key}
                />
              ))}
              <TableHead className="w-24 pr-4 text-right">
                <span className="font-semibold text-xs">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <MasterTableBody
            colSpan={columns}
            loadError={loadError}
            loading={loading}
            onRetry={retry}
          >
            {visible.map((record) => {
              const used = source.isUsed("carriers", record);
              const label = masterRecordLabel("carriers", record, data);
              return (
                <TableRow key={record.id}>
                  {config.fields.map((field, index) => (
                    <TableCell
                      className={cn(
                        "py-2.5",
                        index === 0 && "pl-4",
                        field.type === "number" && "text-right tabular-nums"
                      )}
                      key={field.key}
                    >
                      {masterFieldText(field, record, data)}
                    </TableCell>
                  ))}
                  <TableCell className="py-2.5 pr-4">
                    <MasterActions
                      label={label}
                      onDelete={onDelete}
                      onEdit={onEdit}
                      record={record}
                      used={used}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
            {visible.length === 0 && (
              <TableRow>
                <TableCell colSpan={columns}>
                  <MasterEmptyState category="carriers" hasSearch={Boolean(query)} />
                </TableCell>
              </TableRow>
            )}
          </MasterTableBody>
        </Table>
        {loadError ? null : (
          <TablePagination
            loading={loading}
            onJumpToPage={onJumpToPage}
            onNextPage={onNextPage}
            onPageSizeChange={onPageSizeChange}
            onPreviousPage={onPreviousPage}
            page={page}
            pageJumpKey={`carriers:${search}`}
            pageSize={pageSize}
            pages={pages}
            recordCount={recordCount}
            start={start}
            visibleCount={visible.length}
          />
        )}
      </div>
      <div className="erp-mobile-only erp-mobile-records">
        <MasterMobileBody loadError={loadError} loading={loading} onRetry={retry}>
          {visible.length === 0 ? (
            <MasterEmptyState category="carriers" hasSearch={Boolean(query)} />
          ) : (
            visible.map((record) => {
              const used = source.isUsed("carriers", record);
              const label = masterRecordLabel("carriers", record, data);
              return (
                <article className="flex flex-col gap-3 border bg-card p-4" key={record.id}>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-sm">{label}</h3>
                  </div>
                  <dl className="grid grid-cols-2 gap-3">
                    {config.fields
                      .filter((field) => field.key !== "name")
                      .map((field) => (
                        <div key={field.key}>
                          <dt className="text-muted-foreground text-xs">{field.label}</dt>
                          <dd className="mt-1">{masterFieldText(field, record, data)}</dd>
                        </div>
                      ))}
                  </dl>
                  <MasterActions
                    label={label}
                    onDelete={onDelete}
                    onEdit={onEdit}
                    record={record}
                    used={used}
                  />
                </article>
              );
            })
          )}
        </MasterMobileBody>
        <MobileTablePagination
          onNextPage={onNextPage}
          onPreviousPage={onPreviousPage}
          page={page}
          pages={pages}
        />
      </div>
    </>
  );
}
