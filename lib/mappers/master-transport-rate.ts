import type { MasterRecord } from "@/lib/masters/master-data";
import type { TransportRate, TransportRateInput } from "@/types/transport-rate";

/** Server transport rate → the record shape the shared master UI edits. */
export function transportRateToMasterRecord(rate: TransportRate): MasterRecord {
  return {
    id: rate.id,
    values: {
      carrierId: rate.carrierId,
      quarryId: rate.quarryId,
      rate: rate.rate,
    },
  };
}

export function masterRecordToTransportRateInput(
  record: MasterRecord,
  existing: TransportRate | undefined
): TransportRateInput {
  return {
    carrierId: record.values.carrierId,
    expectedVersion: existing?.version ?? null,
    quarryId: record.values.quarryId,
    rate: record.values.rate,
  };
}
