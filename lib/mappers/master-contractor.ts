import type { MasterRecord } from "@/lib/masters/master-data";
import type {
  Contractor,
  ContractorInput,
  ContractorPayment,
  ContractorPaymentInput,
} from "@/types/contractor";

/** Server contractor → the record shape the shared contractor manager edits. */
export function contractorToMasterRecord(contractor: Contractor): MasterRecord {
  return {
    contractor: {
      archivedOn: contractor.archivedOn ?? undefined,
      closedOn: contractor.closedOn ?? undefined,
      finalizedMonths: contractor.finalizedMonths,
      payments: contractor.payments,
      rates: contractor.rates,
    },
    id: contractor.id,
    values: {
      name: contractor.name,
      startDate: contractor.startDate,
    },
  };
}

export function masterRecordToContractorInput(
  record: MasterRecord,
  existing: Contractor | undefined,
  expectedActiveContractorId: string | null
): ContractorInput {
  return {
    expectedActiveContractorId,
    expectedVersion: existing?.version ?? null,
    name: record.values.name,
    rates: (record.contractor?.rates ?? []).map((rate) => ({
      effectiveOn: rate.effectiveOn,
      rate: rate.rate,
    })),
    startDate: record.values.startDate,
  };
}

export function masterRecordToContractorPaymentInput(
  payment: ContractorPayment,
  expectedVersion: number
): ContractorPaymentInput {
  return {
    amount: payment.amount,
    date: payment.date,
    expectedVersion,
    notes: payment.notes ?? "",
    reference: payment.reference ?? "",
  };
}
