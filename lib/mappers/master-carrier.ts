import type { MasterRecord } from "@/lib/masters/master-data";
import type { Carrier, CarrierInput } from "@/types/carrier";

/** Server carrier → the record shape the shared master UI edits. */
export function carrierToMasterRecord(carrier: Carrier): MasterRecord {
  return {
    id: carrier.id,
    values: { name: carrier.name },
  };
}

export function masterRecordToCarrierInput(
  record: MasterRecord,
  existing: Carrier | undefined
): CarrierInput {
  return {
    expectedVersion: existing?.version ?? null,
    name: record.values.name,
  };
}
