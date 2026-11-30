/** The master lists a factory form fills its dropdowns from, one page at a time. */
export type MasterOptionKind =
  | "carrier"
  | "colour"
  | "consumable"
  | "customer"
  | "dressing"
  | "processing"
  | "quarry"
  | "sawing";

/** One option row: its id, the label the form shows and a secondary value where one exists. */
export interface MasterOption {
  /** A consumable's unit; null where today's option lists show nothing beside the name. */
  detail: string | null;
  id: string;
  label: string;
}

/** One page of a master option search: the rows and the number of options that match. */
export interface MasterOptionPage {
  rows: MasterOption[];
  /** Every option the search matches, across all pages. */
  total: number;
}

/** What one option search filters on; the query key carries every field. */
export interface MasterOptionSearchParams {
  /** Ids the caller has already chosen, left out of the page and the total. */
  exclude?: readonly string[];
  kind: MasterOptionKind;
  /** The quarry whose colours are listed; required for the `colour` kind. */
  quarry?: string | null;
  /** The committed search text, never the half-typed one. */
  search: string;
  /** A consumable type, as the processing form narrows its stock list. */
  type?: string | null;
}
