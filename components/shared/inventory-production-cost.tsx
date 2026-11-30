import { InventoryLandedCost } from "@/components/shared/inventory-landed-cost";
import { InventoryCostBreakdownTable } from "@/components/tables/inventory-cost-breakdown-table";
import { Separator } from "@/components/ui/separator";
import { decimal } from "@/lib/factory/factory-operations";
import type { getInventoryProductionCosts } from "@/lib/factory/inventory-costs";
import type { LotAdmission } from "@/types/lots";

/** The stage breakdown `getInventoryProductionCosts` returns once it reconciles. */
export type InventoryProductionCostBreakdown = NonNullable<
  ReturnType<typeof getInventoryProductionCosts>["breakdown"]
>;

/** The totals the production-cost section renders, so a server read can supply them instead. */
export interface InventoryProductionCostTotals {
  area: number;
  average: number;
  breakdown: InventoryProductionCostBreakdown | null;
  cost: number;
  count: number;
  remaining: { area: number; count: number };
}

interface InventoryProductionCostProps {
  /** The lot's member admissions, so the contractor charge prices them without the records. */
  admissions: readonly LotAdmission[];
  showRemaining?: boolean;
  /** The lot detail read's figures; the lists behind them are never walked. */
  totals: InventoryProductionCostTotals;
}

export function InventoryProductionCost({
  admissions,
  showRemaining = false,
  totals,
}: InventoryProductionCostProps) {
  if (totals.count === 0) {
    return null;
  }
  return (
    <section aria-label="Production cost" className="flex min-w-0 flex-col gap-4">
      <h3 className="font-semibold">Production cost</h3>
      {totals.breakdown ? (
        <InventoryCostBreakdownTable area={totals.area} breakdown={totals.breakdown} />
      ) : (
        <p className="text-muted-foreground text-xs">
          The stage breakdown is unavailable because source logs are missing or do not match the
          recorded slab costs.
        </p>
      )}
      <InventoryLandedCost
        admissions={admissions}
        area={totals.area}
        productionBreakdownAvailable={totals.breakdown !== null}
        productionCostPerSqft={totals.average}
      />
      {showRemaining && totals.remaining.count < totals.count && (
        <>
          <Separator />
          <div className="flex flex-col gap-3">
            <h4 className="font-semibold text-xs">Remaining stock</h4>
            <dl className="flex flex-col gap-2 text-xs">
              {[
                ["Unsold slabs", String(totals.remaining.count)],
                ["Available area", `${decimal(totals.remaining.area)} sq. ft.`],
              ].map(([label, value]) => (
                <div className="flex justify-between gap-3" key={label}>
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="shrink-0 font-medium tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </>
      )}
    </section>
  );
}
