"use client";

import type { ReactNode } from "react";
import { TableBodyError } from "@/components/tables/shared/table-body-error";
import { TableBodySkeleton } from "@/components/tables/shared/table-body-skeleton";
import { TableBody } from "@/components/ui/table";

interface MasterTableBodyProps {
  children: ReactNode;
  /** Rendered columns, so the skeleton and the error row keep the header aligned. */
  colSpan: number;
  loadError?: string | null;
  loading?: boolean;
  onRetry: () => void;
}

/**
 * The master table's body: its rows, a placeholder body while the category list
 * loads, or the error with Retry. The header is rendered by the table itself, so
 * it stays painted in every state and the empty state only shows once the list
 * has settled.
 */
export function MasterTableBody({
  children,
  colSpan,
  loadError = null,
  loading = false,
  onRetry,
}: MasterTableBodyProps) {
  if (loading) return <TableBodySkeleton columns={colSpan} />;
  if (loadError) {
    return (
      <TableBodyError
        colSpan={colSpan}
        message={loadError}
        onRetry={onRetry}
        retryLabel="Try again"
      />
    );
  }
  return <TableBody>{children}</TableBody>;
}
