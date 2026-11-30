import type { MasterRecord } from "@/lib/masters/master-data";
import type { DressingMachine, DressingMachineInput } from "@/types/dressing-machine";

/** Server dressing machine → the record shape the shared master UI edits. */
export function dressingMachineToMasterRecord(machine: DressingMachine): MasterRecord {
  return {
    id: machine.id,
    used: machine.usage.used,
    values: { name: machine.name, rate: machine.rate },
    version: machine.version,
  };
}

export function masterRecordToDressingMachineInput(
  record: MasterRecord,
  original?: MasterRecord
): DressingMachineInput {
  return {
    expectedVersion: original?.version ?? null,
    name: record.values.name,
    rate: record.values.rate,
  };
}
