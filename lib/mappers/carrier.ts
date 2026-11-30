import type { Carrier, CarrierUsage } from "@/types/carrier";

interface CarrierRow {
  id: string;
  name: string;
  version: number;
}

export function emptyCarrierUsage(): CarrierUsage {
  return { used: false };
}

export function mapCarrier(row: CarrierRow, usage: CarrierUsage = emptyCarrierUsage()): Carrier {
  return {
    id: row.id,
    name: row.name,
    usage,
    version: row.version,
  };
}
