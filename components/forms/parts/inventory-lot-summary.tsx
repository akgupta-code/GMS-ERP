import { InventoryLandedCost } from "@/components/shared/inventory-landed-cost";
import { InventoryCostBreakdownTable } from "@/components/tables/inventory-cost-breakdown-table";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  decimal,
  type FactoryDraft,
  type FactoryRecords,
  formatQuotedPrice,
  getInventoryTotals,
} from "@/lib/factory/factory-operations";
import { getInventoryProductionCosts } from "@/lib/factory/inventory-costs";
import type { MasterData } from "@/lib/masters/master-data";
import { type AccessRole, getSectionSummary } from "@/lib/shell/access";
import { formatCost } from "@/utils/format-money";

interface InventoryLotSummaryProps {
  draft: FactoryDraft;
  /** The master rows this draft names, read on demand. */
  master: MasterData;
  onSetQuotedPrice?: () => void;
  records: FactoryRecords;
  role: AccessRole;
}

export function InventoryLotSummary({
  draft,
  master,
  onSetQuotedPrice,
  records,
  role,
}: InventoryLotSummaryProps) {
  const productionCosts =
    role === "admin" ? getInventoryProductionCosts(draft, records, master) : null;
  const totals = productionCosts ?? getInventoryTotals(draft, records);
  const summary = new Map(getSectionSummary(role, "lots", draft, records, master));
  const hasSlabs = totals.count > 0;

  return (
    <aside
      aria-label="Lot summary"
      className="flex min-w-0 flex-col gap-5 border bg-card p-5 lg:sticky lg:top-0"
    >
      <h2 className="font-heading font-semibold text-base">Lot summary</h2>

      <section aria-label="Lot overview" className="flex min-w-0 flex-col gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="wrap-anywhere font-semibold text-base">
            {(draft.values.lotName || "").trim() || "Unnamed lot"}
          </p>
          <p className="wrap-anywhere text-muted-foreground text-xs">
            {hasSlabs
              ? `Source quarry: ${summary.get("Source quarry") || "—"}`
              : "No slabs selected"}
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            <dt className="text-muted-foreground text-xs">Selected slabs</dt>
            <dd className="wrap-anywhere font-semibold text-lg tabular-nums">{totals.count}</dd>
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <dt className="text-muted-foreground text-xs">Total area · sq. ft.</dt>
            <dd className="wrap-anywhere font-semibold text-lg tabular-nums">
              {decimal(totals.area)}
            </dd>
          </div>
        </dl>
      </section>

      <Separator />

      <section aria-label="Per-square-foot rates" className="flex flex-col gap-3">
        <h3 className="font-semibold text-sm">Per sq. ft.</h3>
        <dl className="flex flex-col gap-3 text-xs">
          {productionCosts !== null && (
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted-foreground">Production cost</dt>
              <dd className="wrap-anywhere min-w-0 text-right font-semibold text-base tabular-nums">
                {hasSlabs && totals.area > 0 ? formatCost(productionCosts.average) : "—"}
              </dd>
            </div>
          )}
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-muted-foreground">Reference rate</dt>
            <dd className="wrap-anywhere min-w-0 text-right font-medium tabular-nums">
              {role === "admin" && !(draft.values.quotedPrice || "").trim() && onSetQuotedPrice ? (
                <Button onClick={onSetQuotedPrice} size="sm" type="button" variant="outline">
                  Set quoted price
                </Button>
              ) : (
                formatQuotedPrice(draft.values.quotedPrice)
              )}
            </dd>
          </div>
        </dl>
        {hasSlabs && totals.area <= 0 && (
          <p className="text-muted-foreground text-xs">
            Slab area is needed to calculate costs per sq. ft.
          </p>
        )}
      </section>

      {productionCosts !== null && hasSlabs && (
        <>
          <Separator />
          {productionCosts.breakdown ? (
            <details className="min-w-0 text-xs">
              <summary className="-mx-2 cursor-pointer px-2 py-2 font-medium outline-offset-4 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring">
                Cost breakdown
              </summary>
              <div className="mt-3 flex min-w-0 flex-col gap-2">
                <InventoryCostBreakdownTable
                  area={totals.area}
                  breakdown={productionCosts.breakdown}
                />
              </div>
            </details>
          ) : (
            <p className="text-muted-foreground text-xs">
              Cost breakdown unavailable: source logs are missing or do not match the recorded slab
              costs.
            </p>
          )}
          <InventoryLandedCost
            area={totals.area}
            draft={draft}
            productionBreakdownAvailable={productionCosts.breakdown !== null}
            productionCostPerSqft={productionCosts.average}
            records={records}
          />
        </>
      )}
    </aside>
  );
}
