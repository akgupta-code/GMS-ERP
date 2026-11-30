import type { MasterRecord } from "@/lib/masters/master-data";
import type { SawingMachine, SawingMachineInput } from "@/types/sawing-machine";

/** Server sawing machine → the record shape the shared master UI edits. */
export function sawingMachineToMasterRecord(machine: SawingMachine): MasterRecord {
  return {
    id: machine.id,
    values: { area: machine.area, name: machine.name },
  };
}

export function masterRecordToSawingMachineInput(
  record: MasterRecord,
  existing: SawingMachine | undefined
): SawingMachineInput {
  return {
    area: record.values.area,
    expectedVersion: existing?.version ?? null,
    name: record.values.name,
  };
}
