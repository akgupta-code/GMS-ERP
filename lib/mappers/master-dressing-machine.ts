import type { MasterRecord } from "@/lib/masters/master-data";
import type {
  DressingMachine,
  DressingMachineEditInput,
  DressingMachineInput,
} from "@/types/dressing-machine";

/** Server dressing machine → the record shape the shared master UI edits. */
export function dressingMachineToMasterRecord(machine: DressingMachine): MasterRecord {
  return {
    id: machine.id,
    used: machine.usage.used,
    values: { name: machine.name, rate: machine.rate },
    version: machine.version,
  };
}

/** A new machine: the rate seeds its first period. */
export function masterRecordToDressingMachineInput(record: MasterRecord): DressingMachineInput {
  return {
    expectedVersion: null,
    name: record.values.name,
    rate: record.values.rate,
  };
}

/** An edit: the name and identity only. The rate changes through a previewed rate change. */
export function masterRecordToDressingMachineEditInput(
  record: MasterRecord,
  original: MasterRecord
): DressingMachineEditInput {
  return {
    expectedVersion: original.version ?? null,
    name: record.values.name,
  };
}
