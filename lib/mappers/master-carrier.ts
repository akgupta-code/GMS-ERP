import type { MasterRecord } from "@/lib/masters/master-data";
import type { Carrier, CarrierInput } from "@/types/carrier";

/** Server carrier → the record shape the shared master UI edits. */
export function carrierToMasterRecord(carrier: Carrier): MasterRecord {
  return {
    id: carrier.id,
    used: carrier.usage.used,
    values: { name: carrier.name },
    version: carrier.version,
  };
}

export function masterRecordToCarrierInput(
  record: MasterRecord,
  original?: MasterRecord
): CarrierInput {
  return {
    expectedVersion: original?.version ?? null,
    name: record.values.name,
  };
}
