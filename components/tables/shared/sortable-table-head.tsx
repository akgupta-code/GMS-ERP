"use client";

import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from "lucide-react";
import { type ComponentProps, useCallback } from "react";
import { TableHead } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { SortDirection } from "@/utils/table-sort";

interface SortableTableHeadProps extends ComponentProps<"th"> {
  align?: "left" | "right";
  direction?: SortDirection;
  label: string;
  onSort: (id: string) => void;
  sortKey: string;
}

function sortIcon(direction: SortDirection | undefined) {
  if (direction === "ascending") {
    return ArrowUpIcon;
  }
  if (direction === "descending") {
    return ArrowDownIcon;
  }
  return ChevronsUpDownIcon;
}

/**
 * A column header that sorts the table through its own button. The active
 * column carries `aria-sort`; unsorted sortable columns leave it off.
 */
export function SortableTableHead({
  align = "left",
  className,
  direction,
  label,
  onSort,
  sortKey,
  ...props
}: SortableTableHeadProps) {
  const SortIcon = sortIcon(direction);
  const sort = useCallback(() => onSort(sortKey), [onSort, sortKey]);
  return (
    <TableHead
      aria-sort={direction}
      className={cn("p-0", align === "right" && "text-right", className)}
      {...props}
    >
      <button
        className={cn(
          "flex h-10 w-full items-center gap-1 px-2 text-left font-semibold text-xs",
          "hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2",
          align === "right" && "justify-end text-right"
        )}
        onClick={sort}
        type="button"
      >
        <span className="truncate">{label}</span>
        <SortIcon
          aria-hidden="true"
          className={cn("size-3 shrink-0", direction ? "text-foreground" : "text-muted-foreground")}
        />
      </button>
    </TableHead>
  );
}
