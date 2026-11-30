import { z } from "zod";
import type { ContractorLedgers } from "@/types/contractor";

/**
 * The stored and live entries share one shape. The database strips a null `issue` and rate, so
 * only the always-present fields are required and unknown future fields pass through.
 */
const ledgerEntrySchema = z.looseObject({
  amount: z.number(),
  areaSqft: z.number().optional(),
  date: z.string(),
  dispatchedSqft: z.number().optional(),
  id: z.string(),
  issue: z.string().optional(),
  kind: z.enum(["production", "sale", "payment"]),
  rate: z.number().optional(),
  reference: z.string(),
  slabId: z.string().optional(),
  undispatchedSqft: z.number().optional(),
});

const ledgerMonthSchema = z.strictObject({
  carriedBalance: z.number(),
  closingBalance: z.number(),
  dispatchedSqft: z.number(),
  earned: z.number(),
  entries: z.array(ledgerEntrySchema),
  finalized: z.boolean(),
  month: z.string(),
  paid: z.number(),
  productionAmount: z.number(),
  productionDeduction: z.number(),
  productionGross: z.number(),
  productionSqft: z.number(),
  salesAmount: z.number(),
  salesSqft: z.number(),
  through: z.string(),
  undispatchedSqft: z.number(),
});

const ledgerRowSchema = z.strictObject({
  contractor_id: z.uuid(),
  ledger: z.strictObject({
    balance: z.number(),
    issues: z.array(z.string()),
    months: z.array(ledgerMonthSchema),
    totalEarned: z.number(),
    totalPaid: z.number(),
  }),
});

/**
 * `get_contractor_ledger()` returns one row per contractor. The row shape is checked here so a
 * drifted database payload fails loudly instead of rendering a wrong ledger.
 */
export function mapContractorLedgerRows(rows: unknown[]): ContractorLedgers {
  const ledgers: ContractorLedgers = {};
  for (const row of rows) {
    const parsed = ledgerRowSchema.safeParse(row);
    if (!parsed.success) {
      throw new Error("Unexpected contractor ledger payload.");
    }
    const { contractor_id: contractorId, ledger } = parsed.data;
    ledgers[contractorId] = {
      balance: ledger.balance,
      issues: ledger.issues,
      months: ledger.months,
      totalEarned: ledger.totalEarned,
      totalPaid: ledger.totalPaid,
    };
  }
  return ledgers;
}
