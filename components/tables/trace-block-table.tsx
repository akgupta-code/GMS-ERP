"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { RecordStatusBadge } from "@/components/shared/record-status-badge";
import { Table, TableRow } from "@/components/tables/shared/customizable-table";
import { MobileTablePagination } from "@/components/tables/shared/table-pagination";
import { Button } from "@/components/ui/button";
import { TableBody, TableCell, TableHead, TableHeader } from "@/components/ui/table";
import { TRACE_PATH } from "@/constants/erp-navigation";
import { DEFAULT_PAGE_SIZE } from "@/lib/factory/data";
import { formatFactoryCode } from "@/lib/factory/factory-codes";
import { decimal } from "@/lib/factory/factory-operations";
import { asRecordStatus } from "@/lib/trace/format";
import type { TraceQuarryBlock } from "@/types/trace";

interface TraceBlockTableProps {
  blocks: TraceQuarryBlock[];
}

const PAGE_SIZE = DEFAULT_PAGE_SIZE;

/** The quarry flow's scoped blocks, paged on the client and linked to each block's trace. */
export function TraceBlockTable({ blocks }: TraceBlockTableProps) {
  const [requestedPage, setRequestedPage] = useState(1);
  const pages = Math.max(1, Math.ceil(blocks.length / PAGE_SIZE));
  const page = Math.min(requestedPage, pages);
  const start = (page - 1) * PAGE_SIZE;
  const visible = useMemo(() => blocks.slice(start, start + PAGE_SIZE), [blocks, start]);
  const changePage = useCallback(
    (next: number) => setRequestedPage(Math.min(Math.max(next, 1), pages)),
    [pages]
  );
  const previousPage = useCallback(() => changePage(page - 1), [changePage, page]);
  const nextPage = useCallback(() => changePage(page + 1), [changePage, page]);

  return (
    <section aria-label="Blocks in scope" className="flex min-w-0 flex-col gap-3">
      <h2 className="font-heading font-semibold text-lg">Blocks</h2>
      <div className="hidden overflow-x-auto border bg-card md:block">
        <Table aria-label="Blocks in scope" tableId="trace-blocks">
          <TableHeader>
            <TableRow>
              <TableHead>Block</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Received m³</TableHead>
              <TableHead className="text-right">Pieces</TableHead>
              <TableHead className="text-right">Slabs</TableHead>
              <TableHead className="text-right">Sold sq ft</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.length === 0 ? (
              <TableRow>
                <TableCell className="text-muted-foreground" colSpan={7}>
                  No blocks in this period.
                </TableCell>
              </TableRow>
            ) : (
              visible.map((block) => (
                <TableRow key={block.code}>
                  <TableCell className="font-medium tabular-nums">
                    {formatFactoryCode(block.code)}
                  </TableCell>
                  <TableCell>
                    <RecordStatusBadge status={asRecordStatus(block.status)} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {decimal(block.receivedM3, 3)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{block.pieces}</TableCell>
                  <TableCell className="text-right tabular-nums">{block.slabs}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {decimal(block.soldSqft, 2)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      nativeButton={false}
                      render={
                        <Link href={`${TRACE_PATH}?block=${encodeURIComponent(block.code)}`} />
                      }
                      size="sm"
                      variant="ghost"
                    >
                      Trace block
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <div className="erp-mobile-only erp-mobile-records">
        <ul aria-label="Blocks in scope" className="erp-record-list">
          {visible.length === 0 ? (
            <li className="px-4 py-6 text-muted-foreground text-xs">No blocks in this period.</li>
          ) : (
            visible.map((block) => (
              <li key={block.code}>
                <Button
                  className="erp-record-row"
                  nativeButton={false}
                  render={<Link href={`${TRACE_PATH}?block=${encodeURIComponent(block.code)}`} />}
                  variant="ghost"
                >
                  <span className="erp-record-line">
                    <span className="erp-record-reference">{formatFactoryCode(block.code)}</span>
                    <RecordStatusBadge status={asRecordStatus(block.status)} />
                  </span>
                  <span className="erp-record-line erp-record-meta">
                    <span>Received</span>
                    <span className="tabular-nums">{decimal(block.receivedM3, 3)} m³</span>
                  </span>
                  <span className="erp-record-line erp-record-meta">
                    <span>
                      {block.pieces} {block.pieces === 1 ? "piece" : "pieces"} · {block.slabs}{" "}
                      {block.slabs === 1 ? "slab" : "slabs"}
                    </span>
                    <span className="tabular-nums">{decimal(block.soldSqft, 2)} sq ft sold</span>
                  </span>
                </Button>
              </li>
            ))
          )}
        </ul>
        <MobileTablePagination
          onNextPage={nextPage}
          onPreviousPage={previousPage}
          page={page}
          pages={pages}
        />
      </div>
      <div className="hidden md:block">
        <MobileTablePagination
          onNextPage={nextPage}
          onPreviousPage={previousPage}
          page={page}
          pages={pages}
        />
      </div>
    </section>
  );
}
