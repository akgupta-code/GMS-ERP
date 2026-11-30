import type { DressingMachine, DressingMachineUsage } from "@/types/dressing-machine";

export interface DressingMachineRow {
  dressing_machine_id: string;
  name: string;
  rate_text: string;
  used: boolean;
  version: number;
}

export function mapDressingMachine(
  row: DressingMachineRow,
  usage: DressingMachineUsage = { used: row.used }
): DressingMachine {
  return {
    id: row.dressing_machine_id,
    name: row.name,
    rate: row.rate_text,
    usage,
    version: row.version,
  };
}
