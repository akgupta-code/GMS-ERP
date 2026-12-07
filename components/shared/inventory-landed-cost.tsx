import { useContractorData } from "@/components/providers/contractor-data-provider";
import { INVENTORY_COST_MARKUP_RATE } from "@/constants/inventory-costs";
import { decimal, type FactoryDraft, type FactoryRecords } from "@/lib/factory/factory-operations";
import { formRecords } from "@/lib/factory/form-context";
import { getLotContractorQuoteEstimate } from "@/lib/masters/contractors";
import type { MasterRecord } from "@/lib/masters/master-data";
import type { LotAdmission } from "@/types/lots";
import { formatCost } from "@/utils/format-money";

interface InventoryLandedCostProps {
  /** The members the estimate prices, from the lot detail read. */
  admissions?: readonly LotAdmission[];
  area: number;
  /** The form's live draft; its own records supply the admissions when none are passed. */
  draft?: FactoryDraft;
  productionBreakdownAvailable: boolean;
  productionCostPerSqft: number;
  /** The form's scoped rows; unused once `admissions` carries every member. */
  records?: FactoryRecords;
}

/** The draft `getLotContractorQuoteEstimate` reads when a server read supplied the admissions. */
function admissionDraft(admissions: readonly LotAdmission[]): FactoryDraft {
  return {
    contractorProduction: admissions.map((admission) => ({
      areaSqft: admission.areaSqft,
      slabId: admission.slabCode,
      stockedOn: admission.stockedOn,
    })),
    id: "",
    lines: [],
    selectedIds: admissions.map((admission) => admission.slabCode),
    values: {},
  };
}

function contractorEstimate(
  admissions: readonly LotAdmission[] | undefined,
  draft: FactoryDraft | undefined,
  records: FactoryRecords | undefined,
  contractors: MasterRecord[]
): number | null {
  if (admissions) {
    return getLotContractorQuoteEstimate(admissionDraft(admissions), formRecords(), contractors);
  }
  return draft && records ? getLotContractorQuoteEstimate(draft, records, contractors) : null;
}

export function InventoryLandedCost({
  admissions,
  area,
  draft,
  productionBreakdownAvailable,
  productionCostPerSqft,
  records,
}: InventoryLandedCostProps) {
  // The contractor estimate prices each admission at the rate covering its production date,
  // so it reads the contractor provider rather than the master data provider.
  const { contractors } = useContractorData();
  const estimate = contractorEstimate(admissions, draft, records, contractors);
  const isAvailable = productionBreakdownAvailable && estimate !== null && area > 0;
  const markupPerSqft = productionCostPerSqft * INVENTORY_COST_MARKUP_RATE;
  const contractorEstimatePerSqft = isAvailable ? estimate / area : null;
  const landedCostPerSqft =
    contractorEstimatePerSqft === null
      ? null
      : productionCostPerSqft + markupPerSqft + contractorEstimatePerSqft;
  const totalLandedCost = landedCostPerSqft === null ? null : landedCostPerSqft * area;

  return (
    <section aria-label="Estimated landed cost" className="flex flex-col gap-3">
      <h4 className="font-semibold text-sm">Estimated landed cost</h4>
      {landedCostPerSqft === null || totalLandedCost === null ? (
        <p className="text-muted-foreground text-xs">
          Add a contractor with a rate covering each production date and complete the production
          breakdown to calculate the quotation estimate.
        </p>
      ) : (
        <>
          <dl className="mt-1 flex flex-col divide-y divide-border text-xs">
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-muted-foreground">Production cost / sq. ft.</dt>
              <dd className="wrap-break-word min-w-0 text-right tabular-nums">
                {formatCost(productionCostPerSqft)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-muted-foreground">Mark-up (20%) / sq. ft.</dt>
              <dd className="wrap-break-word min-w-0 text-right tabular-nums">
                {formatCost(markupPerSqft)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-muted-foreground">Contractor charge / sq. ft.</dt>
              <dd className="wrap-break-word min-w-0 text-right tabular-nums">
                {formatCost(contractorEstimatePerSqft ?? 0)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-t py-3">
              <dt className="font-semibold">Estimated landed cost / sq. ft.</dt>
              <dd className="wrap-break-word min-w-0 text-right font-semibold tabular-nums">
                {formatCost(landedCostPerSqft)}
              </dd>
            </div>
          </dl>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border bg-muted p-4">
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-semibold">Total estimated landed cost</p>
              <p className="text-muted-foreground text-xs">{decimal(area)} sq. ft. in this lot</p>
            </div>
            <p className="shrink-0 text-right font-heading font-semibold text-lg tabular-nums">
              {formatCost(totalLandedCost)}
            </p>
          </div>
        </>
      )}
    </section>
  );
}
