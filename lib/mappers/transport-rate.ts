import type { TransportRate, TransportRateUsage } from "@/types/transport-rate";

export interface TransportRateRow {
  carrier_id: string;
  quarry_id: string;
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
    id: row.transport_rate_id,
    quarryId: row.quarry_id,
    rate: row.rate_text,
    usage,
    version: row.version,
  };
}
