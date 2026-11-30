import type { SawingMachine, SawingMachineUsage } from "@/types/sawing-machine";

export interface SawingMachineRow {
  area_text: string;
  name: string;
  sawing_machine_id: string;
  used: boolean;
  version: number;
}

export function mapSawingMachine(
  row: SawingMachineRow,
  usage: SawingMachineUsage = { used: row.used }
): SawingMachine {
  return {
    area: row.area_text,
    id: row.sawing_machine_id,
    name: row.name,
    usage,
    version: row.version,
  };
}
