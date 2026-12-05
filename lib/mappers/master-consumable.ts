import type { ConsumableType } from "@/constants/consumables";
import type { MasterRecord } from "@/lib/masters/master-data";
import type { Consumable, ConsumableEditInput, ConsumableInput } from "@/types/consumable";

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

/** A new consumable: the rate seeds its first period. */
export function masterRecordToConsumableInput(record: MasterRecord): ConsumableInput {
  return {
    expectedVersion: null,
    name: record.values.name,
    rate: record.values.rate,
    type: record.values.type as ConsumableType,
    unit: record.values.unit,
  };
}

/** An edit: the identity fields only. The rate changes through a previewed rate change. */
export function masterRecordToConsumableEditInput(
  record: MasterRecord,
  original: MasterRecord
): ConsumableEditInput {
  return {
    expectedVersion: original.version ?? null,
    name: record.values.name,
    type: record.values.type as ConsumableType,
    unit: record.values.unit,
  };
}
