"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { type MouseEvent, useCallback, useState } from "react";
import { RecordStatusBadge } from "@/components/shared/record-status-badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { decimal } from "@/lib/factory/factory-operations";
import { asRecordStatus, formatTraceCode } from "@/lib/trace/format";
import { traceRecordHref } from "@/lib/trace/modes";
import type { TraceQuarryBlock } from "@/types/trace";

/** Rows per page; the blocks keep the order the flow returned them in. */
const PAGE_SIZE = 20;

interface TraceQuarryBlocksTableProps {
  blocks: TraceQuarryBlock[];
}

function volume(value: number): string {
  return decimal(value, 3);
}

function yieldText(value: number | null): string {
  return value === null ? "—" : `${decimal(value, 1)}%`;
}

/** The quarry's blocks in the period, one row each, paged on the client. Block codes open that block's trace. */
export function TraceQuarryBlocksTable({ blocks }: TraceQuarryBlocksTableProps) {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(blocks.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const start = (current - 1) * PAGE_SIZE;
  const visible = blocks.slice(start, start + PAGE_SIZE);

  const openBlock = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const code = event.currentTarget.dataset.code ?? "";
      router.push(traceRecordHref({ code, kind: "block" }), { scroll: false });
    },
    [router]
  );
  const previousPage = useCallback(() => setPage(current - 1), [current]);
  const nextPage = useCallback(() => setPage(current + 1), [current]);

  return (
    <section className="flex min-w-0 flex-col gap-3 border bg-card p-4">
      <h2 className="font-heading font-semibold text-lg">Blocks</h2>
      <div className="min-w-0 overflow-x-auto border">
        <Table>
          <TableCaption className="sr-only">Blocks in this period</TableCaption>
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className="pl-4">Block</TableHead>
              <TableHead>Quarry</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Received (m³)</TableHead>
              <TableHead className="text-right">Dressed (m³)</TableHead>
              <TableHead className="text-right">Slabs (m³)</TableHead>
              <TableHead className="text-right">Yield (%)</TableHead>
              <TableHead className="pr-4 text-right">Sold (sq ft)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((block) => {
              const label = formatTraceCode("block", block.code);
              const status = asRecordStatus(block.status);
              return (
                <TableRow key={block.code}>
                  <TableCell className="pl-4">
                    <Button
                      aria-label={`Trace ${label}`}
                      className="h-auto p-0 font-medium"
                      data-code={block.code}
                      onClick={openBlock}
                      size="sm"
                      type="button"
                      variant="link"
                    >
                      {label}
                    </Button>
                  </TableCell>
                  <TableCell>{block.quarry}</TableCell>
                  <TableCell>
                    {status ? <RecordStatusBadge status={status} /> : block.status}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {volume(block.receivedM3)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {volume(block.dressedM3)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{volume(block.slabsM3)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {yieldText(block.yieldPct)}
                  </TableCell>
                  <TableCell className="pr-4 text-right tabular-nums">
                    {decimal(block.soldSqft, 2)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {blocks.length > PAGE_SIZE ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" className="text-muted-foreground text-xs">
            {start + 1}–{start + visible.length} of {blocks.length}
          </p>
          <div className="flex items-center gap-2">
            <Button
              aria-label="Previous page"
              disabled={current <= 1}
              onClick={previousPage}
              size="icon"
              type="button"
              variant="outline"
            >
              <ChevronLeftIcon />
            </Button>
            <span className="text-xs tabular-nums">
              {current} / {pages}
            </span>
            <Button
              aria-label="Next page"
              disabled={current >= pages}
              onClick={nextPage}
              size="icon"
              type="button"
              variant="outline"
            >
              <ChevronRightIcon />
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
