import type { TransportRate, TransportRateUsage } from "@/types/transport-rate";

export interface TransportRateRow {
  carrier_id: string;
  carrier_name?: string;
  quarry_id: string;
  quarry_name?: string;
  rate_text: string;
  transport_rate_id: string;
  version: number;
}

export function emptyTransportRateUsage(): TransportRateUsage {
  return { used: false };
}

export function mapTransportRate(
  row: TransportRateRow,
  usage: TransportRateUsage = emptyTransportRateUsage()
): TransportRate {
  return {
    carrierId: row.carrier_id,
    carrierName: row.carrier_name ?? "",
    id: row.transport_rate_id,
    quarryId: row.quarry_id,
    quarryName: row.quarry_name ?? "",
    rate: row.rate_text,
    usage,
    version: row.version,
  };
}
