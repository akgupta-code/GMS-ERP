import type { RatedMasterKind } from "@/types/master-rate";

/** The masters that carry a dated rate. Contractors have their own model and are not here. */
export type RatedCategory = "stock" | "dressing" | "sawing" | "transport";

/**
 * How an identity field is checked and compared: `text` is a trimmed name, `choice` is one of a
 * fixed list, `dependency` is a picked row (its id is the value; its label is shown in the review).
 */
export type IdentityKind = "text" | "choice" | "dependency";

export interface IdentityField {
  key: string;
  kind: IdentityKind;
}

export interface RatedMasterSpec {
  category: RatedCategory;
  /** Choices for a `choice` identity field. */
  choices?: readonly string[];
  /** The identity fields: saved by the master's own save, never by a rate apply. */
  identity: readonly IdentityField[];
  kind: RatedMasterKind;
  /** Lock hints for identity fields, shown under them while they are locked. */
  lockReasons: Readonly<Record<string, string>>;
  /** The field that carries the rate: "rate" for most, "area" for sawing machines (cost / sq. ft.). */
  rateKey: string;
}
