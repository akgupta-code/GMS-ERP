import type { FactoryLine } from "@/lib/factory/factory-operations";

export interface DressingCutAllocation {
  cuts: FactoryLine[];
  id: string;
  machine: string;
  machineLabel: string;
}
