"use client";

import { Button } from "@/components/ui/button";
import { TableBody, TableCell, TableRow } from "@/components/ui/table";

interface TableBodyErrorProps {
  /** Columns the error row spans; the table's rendered column count. */
  colSpan: number;
  message: string;
  onRetry: () => void;
  /** The surface's existing wording, so adopted tables keep their copy. */
  retryLabel?: string;
}

/**
 * Body-only failure state: one full-width cell in the real table, keeping the
 * header and controls usable around it.
 */
export function TableBodyError({
  colSpan,
  message,
  onRetry,
  retryLabel = "Retry",
}: TableBodyErrorProps) {
  return (
    <TableBody data-slot="table-body-error">
      <TableRow className="hover:bg-transparent">
        <TableCell className="px-2 py-6" colSpan={colSpan}>
          <div className="flex flex-col items-start gap-3" role="alert">
            <p className="text-destructive text-sm">{message}</p>
            <Button onClick={onRetry} type="button" variant="outline">
              {retryLabel}
            </Button>
          </div>
        </TableCell>
      </TableRow>
    </TableBody>
  );
}
