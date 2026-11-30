"use client";

import { TableRow } from "@/components/tables/shared/customizable-table";
import { Skeleton } from "@/components/ui/skeleton";
import { TableBody, TableCell } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const COLUMN_WIDTHS = ["w-24", "w-32", "w-16", "w-20", "w-28"] as const;

interface TableBodySkeletonProps {
  /** Cells per row; the table's rendered column count, so the header stays aligned. */
  columns: number;
  /** Accessible label for the busy body, when the surface already has one. */
  label?: string;
  /**
   * Empty cells before the placeholders. A row-group strip occupies the first
   * column across the rows it spans, so a placeholder body needs that slot too.
   */
  leadingCells?: number;
  /** Placeholder rows. Defaults to five, the desktop page height before the fold. */
  rows?: number;
}

/**
 * Body-only placeholder for a loaded table. Render it in place of the rows, never
 * in place of the table: the real header stays painted above it, and the table
 * must not render its empty state while this is showing.
 */
export function TableBodySkeleton({
  columns,
  label,
  leadingCells = 0,
  rows = 5,
}: TableBodySkeletonProps) {
  const rowIndexes = Array.from({ length: rows }, (_, index) => index);
  const columnIndexes = Array.from({ length: columns }, (_, index) => index);
  const leadingIndexes = Array.from({ length: leadingCells }, (_, index) => index);
  return (
    <TableBody aria-busy="true" aria-label={label} data-slot="table-body-skeleton">
      {rowIndexes.map((rowIndex) => (
        <TableRow className="hover:bg-transparent" key={rowIndex}>
          {leadingIndexes.map((leadingIndex) => (
            <TableCell className="p-0" key={`leading-${leadingIndex}`} />
          ))}
          {columnIndexes.map((columnIndex) => (
            <TableCell className="py-2.5" key={columnIndex}>
              <Skeleton
                aria-hidden="true"
                className={cn(
                  "h-4",
                  COLUMN_WIDTHS[(rowIndex + columnIndex) % COLUMN_WIDTHS.length]
                )}
              />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </TableBody>
  );
}
