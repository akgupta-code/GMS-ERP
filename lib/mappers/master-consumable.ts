import type { ConsumableType } from "@/constants/consumables";
import type { MasterRecord } from "@/lib/masters/master-data";
import type { Consumable, ConsumableInput } from "@/types/consumable";

/** Server consumable → the record shape the shared master UI edits. */
export function consumableToMasterRecord(consumable: Consumable): MasterRecord {
  return {
    id: consumable.id,
    used: consumable.usage.used,
    values: {
      name: consumable.name,
      rate: consumable.rate,
      type: consumable.type,
      unit: consumable.unit,
    },
    version: consumable.version,
  };
}

export function masterRecordToConsumableInput(
  record: MasterRecord,
  original?: MasterRecord
): ConsumableInput {
  return {
    expectedVersion: original?.version ?? null,
    name: record.values.name,
    rate: record.values.rate,
    type: record.values.type as ConsumableType,
    unit: record.values.unit,
  };
}
