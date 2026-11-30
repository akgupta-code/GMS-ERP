import type { MasterRecord } from "@/lib/masters/master-data";
import type { SawingMachine, SawingMachineInput } from "@/types/sawing-machine";

/** Server sawing machine → the record shape the shared master UI edits. */
export function sawingMachineToMasterRecord(machine: SawingMachine): MasterRecord {
  return {
    id: machine.id,
    used: machine.usage.used,
    values: { area: machine.area, name: machine.name },
    version: machine.version,
  };
}

export function masterRecordToSawingMachineInput(
  record: MasterRecord,
  original?: MasterRecord
): SawingMachineInput {
  return {
    area: record.values.area,
    expectedVersion: original?.version ?? null,
    name: record.values.name,
  };
}
