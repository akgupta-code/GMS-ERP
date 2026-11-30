export interface ContractorRate {
  effectiveOn: string;
  id: string;
  rate: string;
}

export interface ContractorPayment {
  amount: string;
  date: string;
  id: string;
  notes?: string;
  reference?: string;
}

export interface ContractorDetails {
  /** Exclusive production/dispatch cutoff: the replacement owns this date. */
  archivedOn?: string;
  closedOn?: string;
  finalizedMonths?: ContractorEarningsSnapshot[];
  payments: ContractorPayment[];
  rates: ContractorRate[];
}

export interface ContractorProductionAdmission {
  areaSqft: string;
  slabId: string;
  stockedOn: string;
}

export interface ContractorLedgerEntry {
  amount: number;
  areaSqft?: number;
  date: string;
  dispatchedSqft?: number;
  id: string;
  issue?: string;
  kind: "production" | "sale" | "payment";
  rate?: number;
  reference: string;
  slabId?: string;
  undispatchedSqft?: number;
}

export interface ContractorEarningsSnapshot {
  entries: ContractorLedgerEntry[];
  month: string;
  through: string;
}

export interface ContractorLedgerMonth {
  carriedBalance: number;
  closingBalance: number;
  dispatchedSqft: number;
  earned: number;
  entries: ContractorLedgerEntry[];
  finalized: boolean;
  month: string;
  paid: number;
  productionAmount: number;
  productionDeduction: number;
  productionGross: number;
  productionSqft: number;
  salesAmount: number;
  salesSqft: number;
  through: string;
  undispatchedSqft: number;
}

export interface ContractorLedger {
  balance: number;
  issues: string[];
  months: ContractorLedgerMonth[];
  totalEarned: number;
  totalPaid: number;
}

/** Every contractor's ledger, keyed by contractor id, from the ledger's one read. */
export type ContractorLedgers = Record<string, ContractorLedger>;

/** Server contractor: identity, effective-dated rates, payments, finalized months. */
export interface Contractor {
  archivedOn: string | null;
  closedOn: string | null;
  finalizedMonths: ContractorEarningsSnapshot[];
  id: string;
  name: string;
  payments: ContractorPayment[];
  rates: ContractorRate[];
  startDate: string;
  version: number;
}

export type { ContractorInput, ContractorPaymentInput } from "@/lib/validations/contractor";
