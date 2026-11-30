import type { RecordSection } from "@/lib/factory/record-sections";

export type OperationalFilterSection = RecordSection | "scrap-history" | "scrap-stock";

export type RecordFacetKey =
  | "colour"
  | "quarry"
  | "unit"
  | "carrier"
  | "machine"
  | "inputType"
  | "stage"
  | "consumable"
  | "hasScrap"
  | "available"
  | "quotedPrice"
  | "customer"
  | "pricing"
  | "outputVariance"
  | "measurement"
  | "booking"
  | "recordedBy";

export interface OperationalFilters {
  facets?: Partial<Record<RecordFacetKey, string[]>>;
  from?: string;
  heightMax?: string;
  heightMin?: string;
  lengthMax?: string;
  lengthMin?: string;
  to?: string;
}

export interface RecordFacetDefinition {
  input: "text" | "select";
  items: { label: string; value: string }[];
  key: RecordFacetKey;
  label: string;
  searchable?: boolean;
}

export type AppliedRecordFilter = {
  id: string;
  label: string;
} & (
  | { kind: "facet"; key: RecordFacetKey; value: string }
  | {
      kind: "fields";
      keys: readonly (
        | "search"
        | "status"
        | "from"
        | "to"
        | "lengthMin"
        | "lengthMax"
        | "heightMin"
        | "heightMax"
      )[];
    }
);
