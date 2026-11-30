"use client";

import type { ReactNode } from "react";
import { TableBodyError } from "@/components/tables/shared/table-body-error";
import { TableBodySkeleton } from "@/components/tables/shared/table-body-skeleton";

interface RecordTableBodyProps {
  /** The rows, rendered only once the page has loaded without a failure. */
  children: ReactNode;
  /** Columns the error row spans; the table's rendered column count. */
  columnCount: number;
  error: string | null;
  /** Accessible label for the placeholder rows. */
  label: string;
  loading: boolean;
  onRetry: () => void;
  skeletonColumns: number;
}

/**
 * The body's three states — placeholder rows while the page loads, the read's own error row
 * with retry, and the rows — so every paged table renders them the same way.
 */
export function RecordTableBody({
  children,
  columnCount,
  error,
  label,
  loading,
  onRetry,
  skeletonColumns,
}: RecordTableBodyProps) {
  if (loading) {
    return <TableBodySkeleton columns={skeletonColumns} label={label} />;
  }
  if (error !== null) {
    return <TableBodyError colSpan={columnCount} message={error} onRetry={onRetry} />;
  }
  return <>{children}</>;
}
