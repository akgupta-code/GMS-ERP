import type { MasterRecord } from "@/lib/masters/master-data";
import type { DressingMachine, DressingMachineInput } from "@/types/dressing-machine";

/** Server dressing machine → the record shape the shared master UI edits. */
export function dressingMachineToMasterRecord(machine: DressingMachine): MasterRecord {
  return {
    id: machine.id,
    values: { name: machine.name, rate: machine.rate },
  };
}

export function masterRecordToDressingMachineInput(
  record: MasterRecord,
  existing: DressingMachine | undefined
): DressingMachineInput {
  return {
    expectedVersion: existing?.version ?? null,
    name: record.values.name,
    rate: record.values.rate,
  };
}
