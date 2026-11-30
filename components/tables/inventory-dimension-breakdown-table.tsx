import { Table, TableRow } from "@/components/tables/shared/customizable-table";
import {
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
} from "@/components/ui/table";
import type { FactoryDraft, FactoryRecords } from "@/lib/factory/factory-operations";
import { getInventoryDimensionBreakdown } from "@/utils/inventory-dimensions";

export type InventoryDimensionBreakdown = ReturnType<typeof getInventoryDimensionBreakdown>;

interface InventoryDimensionBreakdownDraftProps {
  draft: FactoryDraft;
  records: FactoryRecords;
}

interface InventoryDimensionBreakdownReadProps {
  /** A server-computed breakdown, so the sheet never groups the loaded slab list itself. */
  breakdown: InventoryDimensionBreakdown;
}

type InventoryDimensionBreakdownTableProps =
  | InventoryDimensionBreakdownDraftProps
  | InventoryDimensionBreakdownReadProps;

export function InventoryDimensionBreakdownTable(props: InventoryDimensionBreakdownTableProps) {
  const { available, count, groups } =
    "breakdown" in props
      ? props.breakdown
      : getInventoryDimensionBreakdown(props.draft, props.records);

  return (
    <section aria-label="Slabs by dimensions" className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h3 className="font-semibold">Slabs by dimensions</h3>
      </div>
      {groups.length > 0 ? (
        <Table tableId="inventory-dimension-breakdown-table">
          <TableCaption className="sr-only">Slab counts by dimensions in this lot</TableCaption>
          <TableHeader className="bg-muted/30 [&_th]:text-muted-foreground">
            <TableRow>
              <TableHead scope="col">L × H (in)</TableHead>
              <TableHead className="text-right" scope="col">
                Total slabs
              </TableHead>
              <TableHead className="text-right" scope="col">
                Available
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {groups.map((group) => (
              <TableRow key={group.key}>
                <TableHead className="tabular-nums" scope="row">
                  {group.dimensions}
                </TableHead>
                <TableCell className="text-right tabular-nums">{group.count}</TableCell>
                <TableCell className="text-right tabular-nums">{group.available}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableHead scope="row">Total</TableHead>
              <TableCell className="text-right tabular-nums">{count}</TableCell>
              <TableCell className="text-right tabular-nums">{available}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      ) : (
        <p className="text-muted-foreground text-xs">No slabs in this lot.</p>
      )}
    </section>
  );
}
