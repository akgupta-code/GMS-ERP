import type { ConsumableType } from "@/constants/consumables";

/** A processing line identity an employee can select; it has no rate. */
interface ProcessingLineOption {
  id: string;
  name: string;
}

/** A consumable identity and its work unit; the rate stays admin-only. */
interface ConsumableOption {
  id: string;
  name: string;
  type: ConsumableType;
  unit: string;
}

export interface ProcessingOptions {
  consumables: ConsumableOption[];
  processingLines: ProcessingLineOption[];
}
