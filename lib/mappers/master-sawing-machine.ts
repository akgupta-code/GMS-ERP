import type { MasterRecord } from "@/lib/masters/master-data";
import type {
  SawingMachine,
  SawingMachineEditInput,
  SawingMachineInput,
} from "@/types/sawing-machine";

/** Server sawing machine → the record shape the shared master UI edits. */
export function sawingMachineToMasterRecord(machine: SawingMachine): MasterRecord {
  return {
    id: machine.id,
    used: machine.usage.used,
    values: { area: machine.area, name: machine.name },
    version: machine.version,
  };
}

/** A new machine: the rate seeds its first period. */
export function masterRecordToSawingMachineInput(record: MasterRecord): SawingMachineInput {
  return {
    area: record.values.area,
    expectedVersion: null,
    name: record.values.name,
  };
}

/** An edit: the name and identity only. The rate changes through a previewed rate change. */
export function masterRecordToSawingMachineEditInput(
  record: MasterRecord,
  original: MasterRecord
): SawingMachineEditInput {
  return {
    expectedVersion: original.version ?? null,
    name: record.values.name,
  };
}
