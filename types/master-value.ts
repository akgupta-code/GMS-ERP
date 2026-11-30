/** One colour of a quarry, as the colour picker and autofill read it. */
export interface QuarryColour {
  id: string;
  name: string;
}

/** One carrier/quarry delivery pair: whether it exists, and its rate for an administrator. */
export interface DeliveryCharge {
  /** True when a rate is configured for the pair, for every member. */
  exists: boolean;
  /** The agreed rate; null for a member who does not see money. */
  rate: string | null;
}

/** The master kinds `master_rates` names and prices. */
export type MasterRateKind = "consumable" | "dressing" | "processing" | "sawing";

/** One master row a draft picked: its name, a consumable's unit and an administrator-only rate. */
export interface MasterRate {
  id: string;
  kind: MasterRateKind;
  name: string;
  /** Rate as exact text; null for a member who does not see money. */
  rate: string | null;
  /** A consumable's work unit, always returned; null for the other kinds. */
  unit: string | null;
}

/** The ids one draft names, grouped by the kind `master_rates` reads. */
export interface MasterRateIds {
  consumables: readonly string[];
  dressing: readonly string[];
  lines: readonly string[];
  sawing: readonly string[];
}
