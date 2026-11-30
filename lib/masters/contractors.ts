import { format } from "date-fns";
import type { FactoryDraft, FactoryRecords } from "@/lib/factory/factory-operations";
import { slabArea } from "@/lib/factory/factory-operations";
import type { MasterRecord } from "@/lib/masters/master-data";
import { validContractorDate as validDate } from "@/lib/validations/contractors";
import type { ContractorProductionAdmission, ContractorRate } from "@/types/contractor";
import { roundTo } from "@/utils/exact-decimal";

/**
 * Ledger amounts are stored in rupees at paise precision, like SQL `round(numeric, 2)`
 * (half away from zero). This is the only rounding the contractor ledger applies.
 */
function cents(value: number): number {
  return roundTo(value, 2);
}
function todayLocal(): string {
  return format(new Date(), "yyyy-MM-dd");
}

function contractorForProductionDate(
  date: string,
  contractors: MasterRecord[]
): MasterRecord | undefined {
  const matches = contractors.filter(
    (item) =>
      validDate(item.values.startDate) &&
      item.values.startDate <= date &&
      (!item.contractor?.archivedOn || date < item.contractor.archivedOn)
  );
  return matches.length === 1 ? matches[0] : undefined;
}

/** The contractor's rate (₹ per sq. ft.) in force on `date`: the latest effective rate not after it. */
function rateForDate(rates: ContractorRate[], date: string): number | undefined {
  const [rate] = rates
    .filter((item) => validDate(item.effectiveOn) && item.effectiveOn <= date)
    .toSorted((a, b) => b.effectiveOn.localeCompare(a.effectiveOn));
  const amount = Number(rate?.rate);
  return Number.isFinite(amount) && amount > 0 ? amount : undefined;
}

export function getContractorCurrentRate(
  contractor: MasterRecord | null,
  today = todayLocal()
): ContractorRate | undefined {
  if (!contractor) return;
  const [rate] =
    contractor.contractor?.rates
      .filter(
        (item) =>
          item.effectiveOn <= today &&
          (!contractor.contractor?.archivedOn ||
            item.effectiveOn < contractor.contractor.archivedOn)
      )
      .toSorted((a, b) => b.effectiveOn.localeCompare(a.effectiveOn)) ?? [];
  return rate;
}

function getLotAdmissions(
  lot: FactoryRecords["lots"][number],
  records: FactoryRecords
): ContractorProductionAdmission[] {
  const saved = new Map(
    lot.operation?.contractorProduction?.map((admission) => [admission.slabId, admission])
  );
  return (
    lot.operation?.selectedIds.map(
      (slabId) =>
        saved.get(slabId) ?? {
          areaSqft: String(
            slabArea(records.slabs.find((slab) => slab.id === slabId)?.operation?.values ?? {})
          ),
          slabId,
          stockedOn: lot.operation?.values.stocked?.slice(0, 10) ?? lot.date,
        }
    ) ?? []
  );
}

/**
 * Estimate in ₹ of a lot's contractor earnings at the draft's current admissions: Σ slab area
 * (sq. ft.) × the rate in force on its production date, rounded to paise. `null` while any
 * admission lacks a date, a rate or a positive area (the lot cannot be quoted yet).
 */
export function getLotContractorQuoteEstimate(
  draft: FactoryDraft,
  records: FactoryRecords,
  contractors: MasterRecord[]
): number | null {
  let total = 0;
  const admissions = getLotAdmissions(
    {
      date: "",
      id: draft.id,
      material: "",
      operation: draft,
      party: "",
      quantity: "",
      related: "",
    },
    records
  );
  for (const admission of admissions) {
    const contractor = contractorForProductionDate(admission.stockedOn, contractors);
    const rate = rateForDate(contractor?.contractor?.rates ?? [], admission.stockedOn);
    const area = Number(admission.areaSqft);
    if (
      !validDate(admission.stockedOn) ||
      rate === undefined ||
      !Number.isFinite(area) ||
      area <= 0
    )
      return null;
    total += area * rate;
  }
  return cents(total);
}
