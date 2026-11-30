import { Table, TableRow } from "@/components/tables/shared/customizable-table";
import { TableBody, TableCaption, TableCell, TableHead, TableHeader } from "@/components/ui/table";
import { money } from "@/lib/factory/factory-operations";
import {
  type getInventoryProductionCosts,
  productionCostStages,
} from "@/lib/factory/inventory-costs";

interface InventoryCostBreakdownTableProps {
  area: number;
  breakdown: NonNullable<ReturnType<typeof getInventoryProductionCosts>["breakdown"]>;
}

export function InventoryCostBreakdownTable({ area, breakdown }: InventoryCostBreakdownTableProps) {
  return (
    <Table tableId="inventory-cost-breakdown-table">
      <TableCaption className="sr-only">
        Production cost per square foot of this lot, by stage
      </TableCaption>
      <TableHeader className="bg-muted/30 [&_th]:text-muted-foreground">
        <TableRow>
          <TableHead scope="col">Stage</TableHead>
          <TableHead className="text-right" scope="col">
            Cost / sq. ft.
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {productionCostStages.map(({ key, label }) => (
          <TableRow key={key}>
            <TableHead scope="row">{label}</TableHead>
            <TableCell className="text-right tabular-nums">
              {area > 0 ? money((breakdown[key] ?? 0) / area, 2) : "—"}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
