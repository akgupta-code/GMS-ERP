import type { ConsumableType } from "@/constants/consumables";
import type { Consumable, ConsumableUsage } from "@/types/consumable";

export interface ConsumableRow {
  consumable_id: string;
  name: string;
  rate_text: string;
  /** One of the approved consumable types; the table check constraint enforces it. */
  type: string;
  unit: string;
  used: boolean;
  version: number;
}

export function mapConsumable(
  row: ConsumableRow,
  usage: ConsumableUsage = { used: row.used }
): Consumable {
  return {
    id: row.consumable_id,
    name: row.name,
    rate: row.rate_text,
    type: row.type as ConsumableType,
    unit: row.unit,
    usage,
    version: row.version,
  };
}
