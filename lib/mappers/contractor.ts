import { z } from "zod";
import type { Contractor } from "@/types/contractor";

const rateSchema = z.strictObject({
  effectiveOn: z.string(),
  id: z.uuid(),
  rate: z.string(),
});

const paymentSchema = z.strictObject({
  amount: z.string(),
  date: z.string(),
  id: z.uuid(),
  notes: z.string(),
  reference: z.string(),
});

// Entries stay empty until lots/inventory is integrated; the loose object lets that
// module add its production and sale fields without a mapping change here.
const entrySchema = z.looseObject({
  amount: z.number(),
  date: z.string(),
  id: z.string(),
  kind: z.enum(["production", "sale", "payment"]),
  reference: z.string(),
});

const snapshotSchema = z.strictObject({
  entries: z.array(entrySchema),
  month: z.string(),
  through: z.string(),
});

const contractorRowSchema = z.strictObject({
  archived_on: z.string().nullable(),
  closed_on: z.string().nullable(),
  contractor_id: z.uuid(),
  finalized_months: z.array(snapshotSchema),
  name: z.string(),
  payments: z.array(paymentSchema),
  rates: z.array(rateSchema),
  start_date: z.string(),
  version: z.number(),
});

export type ContractorRow = z.infer<typeof contractorRowSchema>;

/**
 * `list_contractors()` returns one row per contractor with ordered jsonb children. The
 * row shape is checked here so a drifted database payload fails loudly instead of
 * rendering a wrong ledger.
 */
export function mapContractorRows(rows: ContractorRow[]): Contractor[] {
  const contractors: Contractor[] = [];
  for (const row of rows) {
    const parsed = contractorRowSchema.safeParse(row);
    if (!parsed.success) {
      throw new Error("Unexpected contractor payload.");
    }
    const value = parsed.data;
    contractors.push({
      archivedOn: value.archived_on,
      closedOn: value.closed_on,
      finalizedMonths: value.finalized_months,
      id: value.contractor_id,
      name: value.name,
      payments: value.payments,
      rates: value.rates,
      startDate: value.start_date,
      version: value.version,
    });
  }
  return contractors;
}
