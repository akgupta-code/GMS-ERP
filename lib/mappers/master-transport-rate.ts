import type { MasterRecord } from "@/lib/masters/master-data";
import type {
  TransportRate,
  TransportRateEditInput,
  TransportRateInput,
} from "@/types/transport-rate";

/**
 * Server transport rate → the record shape the shared master UI edits. The joined carrier and
 * quarry names ride along as labels, so the row and the edit form name the pair without reading
 * either list.
 */
export function transportRateToMasterRecord(rate: TransportRate): MasterRecord {
  return {
    id: rate.id,
    labels: {
      carrierId: rate.carrierName,
      quarryId: rate.quarryName,
    },
    used: rate.usage.used,
    values: {
      carrierId: rate.carrierId,
      quarryId: rate.quarryId,
      rate: rate.rate,
    },
    version: rate.version,
  };
}

/** A new transport rate: the charge seeds its first period. */
export function masterRecordToTransportRateInput(record: MasterRecord): TransportRateInput {
  return {
    carrierId: record.values.carrierId,
    expectedVersion: null,
    quarryId: record.values.quarryId,
    rate: record.values.rate,
  };
}

/** An edit: the pair only. The charge changes through a previewed rate change. */
export function masterRecordToTransportRateEditInput(
  record: MasterRecord,
  original: MasterRecord
): TransportRateEditInput {
  return {
    carrierId: record.values.carrierId,
    expectedVersion: original.version ?? null,
    quarryId: record.values.quarryId,
  };
}
