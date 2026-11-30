"use client";

import {
  Children,
  type ComponentProps,
  cloneElement,
  createContext,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useContext,
  useMemo,
} from "react";
import { SortableTableHead } from "@/components/tables/shared/sortable-table-head";
import { TableColumnControls } from "@/components/tables/shared/table-column-controls";
import {
  Table as BaseTable,
  TableRow as BaseTableRow,
  TableCell,
  TableHead,
  TableHeader,
} from "@/components/ui/table";
import { useTableColumns } from "@/hooks/use-table-columns";
import type { TableColumn } from "@/types/table-columns";

interface ColumnContext {
  columns: TableColumn[];
  visible: TableColumn[];
}

const TableColumnsContext = createContext<ColumnContext | null>(null);

// Only inspect the table's explicit structure, never call child components.
function elements(children: ReactNode): ReactElement<CellProps>[] {
  return Children.toArray(children).flatMap((child) => {
    if (!isValidElement<CellProps>(child)) return [];
    return child.type === Fragment ? elements(child.props.children) : [child];
  });
}

function textContent(children: ReactNode): string {
  return Children.toArray(children)
    .map((child) => {
      if (typeof child === "string" || typeof child === "number") return String(child);
      return isValidElement<CellProps>(child) ? textContent(child.props.children) : "";
    })
    .join("");
}

interface CellProps extends ComponentProps<"td"> {
  "data-column-id"?: string;
  "data-column-label"?: string;
  "data-column-role"?: "group" | "selection";
  "data-pinned"?: string;
  /** Sortable heads carry their label as a prop instead of as cell children. */
  label?: string;
}

/** Header and body cells the wrappers may reorder; anything else is left alone. */
function isTablePart(cell: ReactElement<CellProps>): boolean {
  return cell.type === TableCell || cell.type === TableHead || cell.type === SortableTableHead;
}

function readColumns(children: ReactNode): TableColumn[] {
  const header = elements(children).find((child) => child.type === TableHeader);
  const row = elements(header?.props.children).find((child) => child.type === TableRow);
  return elements(row?.props.children).map((head, index) => {
    const role = head.props["data-column-role"];
    const label =
      head.props["data-column-label"] ??
      head.props.label ??
      textContent(head.props.children).trim();
    const id = head.props["data-column-id"] ?? label;
    let lock: TableColumn["lock"];
    if (label === "Actions") lock = "end";
    else if (role || head.props["data-pinned"] === "left") lock = "start";
    return { id, index, label, lock, role };
  });
}

interface TableProps extends ComponentProps<typeof BaseTable> {
  columnControlsTargetId?: string;
  customizableColumns?: boolean;
  defaultHiddenColumns?: readonly string[];
  tableId: string;
}

export function Table({
  children,
  columnControlsTargetId,
  customizableColumns = false,
  defaultHiddenColumns,
  tableId,
  ...props
}: TableProps) {
  const columns = useMemo(() => readColumns(children), [children]);
  const layout = useTableColumns(tableId, columns, customizableColumns, defaultHiddenColumns);
  const context = useMemo(() => ({ columns, visible: layout.visible }), [columns, layout.visible]);
  return (
    <TableColumnsContext value={context}>
      {customizableColumns ? (
        <TableColumnControls
          columnControlsTargetId={columnControlsTargetId}
          label={props["aria-label"] ?? tableId.replaceAll("-", " ")}
          layout={layout}
        />
      ) : null}
      <BaseTable {...props}>{children}</BaseTable>
    </TableColumnsContext>
  );
}

interface TableRowProps extends ComponentProps<typeof BaseTableRow> {}

export function TableRow({ children, ...props }: TableRowProps) {
  const context = useContext(TableColumnsContext);
  if (!context) return <BaseTableRow {...props}>{children}</BaseTableRow>;
  const cells = elements(children);
  // Empty states span whichever columns the user currently shows.
  if (cells.length === 1 && (cells[0].props.colSpan ?? 1) > 1) {
    return (
      <BaseTableRow {...props}>
        {cloneElement(cells[0], { colSpan: context.visible.length })}
      </BaseTableRow>
    );
  }
  // A row-group strip occupies the first slot across all subsequent rows.
  const offset =
    context.columns[0]?.role === "group" && cells.length === context.columns.length - 1 ? 1 : 0;
  const ordered = context.visible.flatMap((column) => {
    const cell = cells[column.index - offset];
    if (!(cell && isTablePart(cell))) return [];
    return [cloneElement(cell, { key: column.id })];
  });
  return <BaseTableRow {...props}>{ordered}</BaseTableRow>;
}
